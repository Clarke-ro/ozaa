import { randomUUID } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { and, eq, gte, isNull, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { idempotencyKeys, media, menuImports, menuItems, modifierGroups } from '../db/schema.ts';
import { body, Problem } from '../http/problem.ts';
import type { MediaStorage } from '../media/storage.ts';
import { roleAt, ROLES, signedIn, type OwnerDeps } from '../owner/staff.ts';
import type { MenuImportApplyRequest, MenuImportJob } from '../shared/types.ts';
import { touchMenu } from '../venues/menuVersion.ts';
import { venueRowById } from '../venues/venueData.ts';
import { queueChannelMenuSync } from '../connectors/autoSync.ts';
import type { MenuAiReader } from '../menuImport/aiReader.ts';
import type { BrowserRenderer } from '../menuImport/browserRender.ts';
import { applyMenuImport } from '../menuImport/applyImport.ts';
import { buildImportDraft } from '../menuImport/buildDraft.ts';
import { readMenuSources } from '../menuImport/readSources.ts';
import type { ResolveHost } from '../menuImport/ssrf.ts';

const SOURCE_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'text/csv': 'csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};

const SOURCE_TYPES = Object.keys(SOURCE_EXT) as [string, ...string[]];
const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const UPLOAD_TTL_MS = 2 * 60 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
const IMPORT_ID = /^imp_[A-Za-z0-9]+$/;
const DIETARY = z.enum(['vegetarian', 'vegan', 'gluten_free', 'halal', 'spicy']);

const uploadBody = z.object({
  filename: z.string().min(1).max(160),
  contentType: z.enum(SOURCE_TYPES),
  sizeBytes: z.number().int().min(1).max(MAX_SOURCE_BYTES),
});

const createImportBody = z
  .object({
    mode: z.enum(['files', 'url', 'text']),
    files: z
      .array(
        z.object({
          mediaId: z.string().min(1).max(80),
          filename: z.string().min(1).max(160),
          contentType: z.enum(SOURCE_TYPES),
        }),
      )
      .min(1)
      .max(12)
      .optional(),
    url: z.url().max(500).optional(),
    text: z.string().min(1).max(40_000).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.mode === 'files' && (!val.files || val.files.length === 0)) {
      ctx.addIssue({ code: 'custom', message: 'Upload at least one file.' });
    }
    if (val.mode === 'url' && !val.url) {
      ctx.addIssue({ code: 'custom', message: 'Enter a website link.' });
    }
    if (val.mode === 'text' && !val.text?.trim()) {
      ctx.addIssue({ code: 'custom', message: 'Paste or enter some menu text.' });
    }
  });

const applyBody = z.object({
  items: z
    .array(
      z.object({
        key: z.string().min(1),
        categoryName: z.string().min(1).max(60),
        name: z.string().min(1).max(100),
        description: z.string().max(400).nullable().optional(),
        pricePesewas: z.number().int().min(0).max(100_000_000),
        dietary: z.array(DIETARY).optional(),
        allergens: z.array(z.string().min(1).max(40)).max(20).optional(),
        photoMediaId: z.string().nullable().optional(),
        modifierGroupKeys: z.array(z.string()).optional(),
        duplicateOfItemId: z.string().nullable().optional(),
        mergeAction: z.enum(['create', 'update', 'skip']),
      }),
    )
    .min(1)
    .max(400),
  modifierGroups: z
    .array(
      z.object({
        key: z.string().min(1),
        name: z.string().min(1).max(80),
        min: z.number().int().min(0).max(80),
        max: z.number().int().min(1).max(80),
        options: z
          .array(
            z.object({
              name: z.string().min(1).max(80),
              pricePesewas: z.number().int().min(0).max(100_000_000),
            }),
          )
          .min(1)
          .max(80),
        existingGroupId: z.string().nullable().optional(),
      }),
    )
    .max(40)
    .optional(),
  questionAnswers: z
    .array(z.object({ questionId: z.string(), optionId: z.string() }))
    .max(10)
    .optional(),
});

export type OwnerMenuImportDeps = OwnerDeps & {
  storage: MediaStorage | null;
  /** Optional dedicated bucket for temporary menu source files (defaults to `storage`). */
  sourceStorage?: MediaStorage | null;
  aiReader?: MenuAiReader | null;
  /** Optional headless-browser renderer fallback for JavaScript-rendered menu websites. */
  browserRenderer?: BrowserRenderer | null;
  /** Daily per-venue menu import limit (default 20) to bound AI spend. */
  menuImportDailyLimit?: number;
  connectorsEnabled?: boolean;
  /** Optional overrides for deterministic tests (SSRF-safe URL fetching). */
  fetchWebsite?: typeof fetch;
  resolveHost?: ResolveHost;
};

function jobFromRow(row: typeof menuImports.$inferSelect): MenuImportJob {
  return {
    id: row.id,
    venueId: row.venueId,
    mode: row.mode,
    status: row.status,
    progressPercent: row.progressPercent,
    statusText: row.statusText,
    sourceUrl: row.sourceUrl,
    files: row.files as MenuImportJob['files'],
    questions: row.questions as MenuImportJob['questions'],
    modifierGroups: row.modifierGroups as MenuImportJob['modifierGroups'],
    items: row.items as MenuImportJob['items'],
    summary: row.summary as MenuImportJob['summary'],
    error: row.error,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Menu setup import routes (api/openapi.yaml owner-menu, menu-imports).
 * Owners and managers only (`ROLES.menu`). Temporary source files live under a private prefix
 * and are deleted immediately after reading (and swept by retention if left unused).
 */
export function ownerMenuImportRoutes(deps: OwnerMenuImportDeps) {
  const app = new Hono();
  const { db } = deps;
  const dailyLimit = deps.menuImportDailyLimit ?? 20;
  const sourceStorage = deps.sourceStorage !== undefined ? deps.sourceStorage : deps.storage;

  const editorAt = async (c: Context) => {
    const venueId = c.req.param('venueId') ?? '';
    roleAt(await signedIn(c, deps), venueId, ROLES.menu);
    await venueRowById(db, venueId);
    return venueId;
  };

  app.post('/owner/venues/:venueId/menu-imports/uploads', async (c) => {
    const venueId = await editorAt(c);
    const input = await body(c, uploadBody);
    if (!sourceStorage) {
      throw new Problem(
        503,
        'uploads_not_ready',
        'File uploads are not set up on this server yet.',
      );
    }
    const mediaId = `med_${randomUUID().replaceAll('-', '')}`;
    const ext = SOURCE_EXT[input.contentType] ?? 'bin';
    const path = `private/menu-sources/${venueId}/${mediaId}.${ext}`;
    const uploadUrl = await sourceStorage.signUpload(path);
    await db.insert(media).values({
      id: mediaId,
      venueId,
      kind: 'menu_source',
      contentType: input.contentType,
      path,
    });
    return c.json(
      { mediaId, uploadUrl, expiresAt: new Date(deps.now() + UPLOAD_TTL_MS).toISOString() },
      201,
    );
  });

  app.post('/owner/venues/:venueId/menu-imports', async (c) => {
    const venueId = await editorAt(c);
    const input = await body(c, createImportBody);

    const idemKey = c.req.header('Idempotency-Key');
    if (idemKey) {
      const [seen] = await db
        .select()
        .from(idempotencyKeys)
        .where(
          and(
            eq(idempotencyKeys.scope, `menu_import:${venueId}`),
            eq(idempotencyKeys.key, idemKey),
          ),
        );
      if (seen) return c.json(seen.body, seen.status as 201);
    }

    const since = new Date(deps.now() - DAY_MS);
    const [countRow] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(menuImports)
      .where(
        and(
          eq(menuImports.venueId, venueId),
          gte(menuImports.createdAt, since),
          ne(menuImports.status, 'failed'),
        ),
      );
    if ((countRow?.n ?? 0) >= dailyLimit) {
      throw new Problem(
        429,
        'import_limit',
        `You have reached today's limit of ${dailyLimit} menu imports. Try again tomorrow.`,
      );
    }

    const { rawItems, rawGroups, files, sourceUrl } = await readMenuSources(db, venueId, input, {
      ...deps,
      storage: sourceStorage,
      dishStorage: deps.storage,
    });
    const existingRows = await db
      .select({ id: menuItems.id, name: menuItems.name, pricePesewas: menuItems.pricePesewas })
      .from(menuItems)
      .where(and(eq(menuItems.venueId, venueId), isNull(menuItems.deletedAt)));
    const existingGroupRows = await db
      .select({ id: modifierGroups.id, name: modifierGroups.name })
      .from(modifierGroups)
      .where(eq(modifierGroups.venueId, venueId));

    const draft = buildImportDraft({
      rawItems,
      rawGroups,
      existingItems: existingRows.map((r) => ({
        id: r.id,
        name: (r.name as { en: string }).en,
        pricePesewas: r.pricePesewas,
      })),
      existingGroups: existingGroupRows.map((g) => ({
        id: g.id,
        name: (g.name as { en: string }).en,
      })),
    });

    const errorMessage =
      draft.items.length > 0
        ? null
        : (files.find((f) => f.status === 'failed')?.error ??
          'No dishes could be read. Check the file or paste one dish per line with its price.');

    const nowDate = new Date(deps.now());
    const id = `imp_${randomUUID().replaceAll('-', '')}`;
    const status = draft.items.length > 0 ? 'ready' : 'failed';
    const [inserted] = await db
      .insert(menuImports)
      .values({
        id,
        venueId,
        mode: input.mode,
        status,
        progressPercent: 100,
        statusText:
          status === 'ready'
            ? `Found ${draft.items.length} dishes across ${draft.summary.categoriesCount} sections`
            : 'Could not read menu',
        sourceUrl,
        files,
        questions: draft.questions,
        modifierGroups: draft.modifierGroups,
        items: draft.items,
        summary: draft.summary,
        error: errorMessage,
        createdAt: nowDate,
        updatedAt: nowDate,
      })
      .returning();

    const job = jobFromRow(inserted!);
    if (idemKey) {
      await db
        .insert(idempotencyKeys)
        .values({ scope: `menu_import:${venueId}`, key: idemKey, status: 201, body: job })
        .onConflictDoNothing();
    }
    return c.json(job, 201);
  });

  app.get('/owner/venues/:venueId/menu-imports/:importId', async (c) => {
    const venueId = await editorAt(c);
    const importId = c.req.param('importId') ?? '';
    if (!IMPORT_ID.test(importId)) {
      throw new Problem(404, 'import_not_found', 'We could not find that menu import.');
    }
    const [row] = await db
      .select()
      .from(menuImports)
      .where(and(eq(menuImports.id, importId), eq(menuImports.venueId, venueId)));
    if (!row) throw new Problem(404, 'import_not_found', 'We could not find that menu import.');
    return c.json(jobFromRow(row));
  });

  app.post('/owner/venues/:venueId/menu-imports/:importId/apply', async (c) => {
    const venueId = await editorAt(c);
    const importId = c.req.param('importId') ?? '';
    if (!IMPORT_ID.test(importId)) {
      throw new Problem(404, 'import_not_found', 'We could not find that menu import.');
    }
    const input = (await body(c, applyBody)) as MenuImportApplyRequest;

    const idemKey = c.req.header('Idempotency-Key');
    if (idemKey) {
      const [seen] = await db
        .select()
        .from(idempotencyKeys)
        .where(
          and(
            eq(idempotencyKeys.scope, `menu_import_apply:${importId}`),
            eq(idempotencyKeys.key, idemKey),
          ),
        );
      if (seen) return c.json(seen.body, seen.status as 200);
    }

    const result = await applyMenuImport(db, venueId, importId, input, deps.now(), deps.storage);

    if (idemKey) {
      await db
        .insert(idempotencyKeys)
        .values({
          scope: `menu_import_apply:${importId}`,
          key: idemKey,
          status: 200,
          body: result,
        })
        .onConflictDoNothing();
    }

    await touchMenu(db, venueId, deps.now());
    if (deps.connectorsEnabled) {
      await queueChannelMenuSync(db, venueId, deps.now());
    }
    return c.json(result, 200);
  });

  return app;
}
