import { and, eq, inArray } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { media } from '../db/schema.ts';
import { Problem } from '../http/problem.ts';
import type { MediaStorage } from '../media/storage.ts';
import type { MenuImportFileProgress } from '../shared/types.ts';
import type { MenuAiReader } from './aiReader.ts';
import type { RawModifierGroup } from './buildDraft.ts';
import { looksLikeCsvMenu, parseCsvMenu, parseDocxMenu, parseXlsxMenu } from './spreadsheet.ts';
import { fetchSafeWebsiteMenu, type ResolveHost } from './ssrf.ts';
import { parsePlainTextMenu, type ParsedDraftItem } from './textParser.ts';

const MAX_SOURCE_BYTES = 15 * 1024 * 1024;

export type SourceInput = {
  mode: 'files' | 'url' | 'text';
  files?: { mediaId: string; filename: string; contentType: string }[];
  url?: string;
  text?: string;
};

export type ReadSourcesResult = {
  rawItems: ParsedDraftItem[];
  rawGroups: RawModifierGroup[];
  files: MenuImportFileProgress[];
  sourceUrl: string | null;
};

/**
 * Reads dishes from the chosen source (uploaded files, website link, or pasted text).
 * Spreadsheets (CSV/XLSX) and Word docs parse deterministically; photos/PDFs go to `aiReader`.
 * Uploaded temporary files are deleted from storage right after reading.
 */
export async function readMenuSources(
  db: Db,
  venueId: string,
  input: SourceInput,
  deps: {
    storage: MediaStorage | null;
    aiReader?: MenuAiReader | null;
    fetchWebsite?: typeof fetch;
    resolveHost?: ResolveHost;
  },
): Promise<ReadSourcesResult> {
  const rawItems: ParsedDraftItem[] = [];
  const rawGroups: RawModifierGroup[] = [];
  const fileProgress: MenuImportFileProgress[] = [];

  if (input.mode === 'text') {
    const bodyText = input.text ?? '';
    const parsed = looksLikeCsvMenu(bodyText)
      ? parseCsvMenu(bodyText, 'Pasted text')
      : parsePlainTextMenu(bodyText, 'Pasted text');
    rawItems.push(...parsed);
    if (rawItems.length === 0 && deps.aiReader?.readText) {
      const ai = await deps.aiReader.readText(bodyText, 'Pasted text');
      rawItems.push(...ai.items);
      rawGroups.push(...ai.modifierGroups);
    }
    return { rawItems, rawGroups, files: fileProgress, sourceUrl: null };
  }

  if (input.mode === 'url') {
    const fetched = await fetchSafeWebsiteMenu(input.url!, {
      fetchFn: deps.fetchWebsite,
      resolveHost: deps.resolveHost,
    });
    const deterministic = parsePlainTextMenu(fetched.text, fetched.finalUrl, { strict: true });
    rawItems.push(...deterministic);

    const needsAiCleanup =
      fetched.sourceKind === 'html' &&
      !fetched.looksLikeSpaShell &&
      fetched.text.length >= 20 &&
      (rawItems.length === 0 || (rawItems.length < 3 && fetched.text.length > 600));

    if (needsAiCleanup && deps.aiReader?.readText) {
      const ai = await deps.aiReader.readText(fetched.text.slice(0, 40_000), fetched.finalUrl);
      if (ai.items.length > rawItems.length) {
        rawItems.length = 0;
        rawItems.push(...ai.items);
        rawGroups.push(...ai.modifierGroups);
      }
    }

    if (rawItems.length === 0) {
      if (fetched.looksLikeSpaShell) {
        throw new Problem(
          400,
          'js_rendered_url',
          'That website loads its menu with JavaScript, so we cannot read it automatically. Open the menu in your browser, copy the menu text (or take a screenshot), and import it here.',
        );
      }
      throw new Problem(
        400,
        'no_dishes_found',
        'We could not find dishes and prices on that page. Make sure the link goes straight to the menu page, or copy and paste the menu text instead.',
      );
    }

    return { rawItems, rawGroups, files: fileProgress, sourceUrl: fetched.finalUrl };
  }

  const files = input.files ?? [];
  if (!deps.storage) {
    throw new Problem(503, 'uploads_not_ready', 'File uploads are not set up on this server yet.');
  }
  const mediaIds = files.map((f) => f.mediaId);
  const rows = await db
    .select()
    .from(media)
    .where(
      and(eq(media.venueId, venueId), eq(media.kind, 'menu_source'), inArray(media.id, mediaIds)),
    );
  const byId = new Map(rows.map((r) => [r.id, r]));
  if (byId.size !== new Set(mediaIds).size) {
    throw new Problem(400, 'unknown_upload', 'One of those uploaded files was not found.');
  }

  const toDelete: { id: string; path: string }[] = [];
  for (const file of files) {
    const row = byId.get(file.mediaId)!;
    toDelete.push({ id: row.id, path: row.path });
    const bytes = deps.storage.downloadPrivate
      ? await deps.storage.downloadPrivate(row.path, MAX_SOURCE_BYTES + 1024 * 1024)
      : await deps.storage.download(row.path);
    if (!bytes) {
      fileProgress.push({
        mediaId: file.mediaId,
        filename: file.filename,
        status: 'failed',
        itemsFound: 0,
        pageCount: null,
        previewUrl: null,
        error: 'File was not uploaded or expired.',
      });
      continue;
    }

    try {
      let found: ParsedDraftItem[] = [];
      if (file.contentType === 'text/csv') {
        found = parseCsvMenu(new TextDecoder('utf-8').decode(bytes), file.filename);
      } else if (
        file.contentType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      ) {
        found = parseXlsxMenu(bytes, file.filename);
      } else if (
        file.contentType ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ) {
        found = parseDocxMenu(bytes, file.filename);
      } else if (deps.aiReader) {
        const offset = rawItems.length;
        const ai = await deps.aiReader.readFile({
          filename: file.filename,
          contentType: file.contentType,
          bytes,
        });
        found = ai.items;
        for (const g of ai.modifierGroups) {
          rawGroups.push({
            ...g,
            key: `grp_${rawGroups.length + 1}`,
            itemIndexes: g.itemIndexes.map((idx) => idx + offset),
          });
        }
      } else {
        fileProgress.push({
          mediaId: file.mediaId,
          filename: file.filename,
          status: 'failed',
          itemsFound: 0,
          pageCount: null,
          previewUrl: null,
          error:
            'AI photo and PDF reading is not configured on this server yet. Upload CSV/Excel/Word or paste text.',
        });
        continue;
      }

      rawItems.push(...found);
      fileProgress.push({
        mediaId: file.mediaId,
        filename: file.filename,
        status: 'done',
        itemsFound: found.length,
        pageCount: 1,
        previewUrl: null,
        error: null,
      });
    } catch {
      fileProgress.push({
        mediaId: file.mediaId,
        filename: file.filename,
        status: 'failed',
        itemsFound: 0,
        pageCount: null,
        previewUrl: null,
        error: 'Could not read dishes from this file.',
      });
    }
  }

  // Delete temporary source files immediately after reading; unused uploads are also swept daily.
  for (const temp of toDelete) {
    if (await deps.storage.remove(temp.path)) {
      await db.delete(media).where(eq(media.id, temp.id));
    }
  }

  return { rawItems, rawGroups, files: fileProgress, sourceUrl: null };
}
