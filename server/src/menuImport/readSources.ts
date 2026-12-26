import { randomUUID } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { media } from '../db/schema.ts';
import { Problem } from '../http/problem.ts';
import { shrink } from '../media/shrink.ts';
import type { MediaStorage } from '../media/storage.ts';
import type { MenuImportFileProgress } from '../shared/types.ts';
import type { MenuAiReader } from './aiReader.ts';
import type { BrowserRenderer } from './browserRender.ts';
import type { RawModifierGroup } from './buildDraft.ts';
import { extractWebsiteMenu } from './htmlExtract.ts';
import { extractPdfJpegs } from './pdfImages.ts';
import { looksLikeCsvMenu, parseCsvMenu, parseDocxMenu, parseXlsxMenu } from './spreadsheet.ts';
import { assertSafePublicUrl, fetchSafeWebsiteMenu, type ResolveHost } from './ssrf.ts';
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

function looksIncompleteTable(items: readonly ParsedDraftItem[]): boolean {
  if (items.length === 0) return true;
  const priced = items.filter((item) => item.pricePesewas !== null).length;
  return priced < Math.ceil(items.length * 0.5);
}

async function attachPdfDishPhotos(input: {
  db: Db;
  venueId: string;
  dishStorage: MediaStorage | null;
  aiReader: MenuAiReader;
  pdfBytes: Uint8Array;
  items: ParsedDraftItem[];
}): Promise<void> {
  if (!input.dishStorage || !input.aiReader.matchPhotos || input.items.length === 0) return;
  const extracted = await extractPdfJpegs(input.pdfBytes);
  if (extracted.length === 0) return;

  const matches = await input.aiReader.matchPhotos(
    input.items.map((item, index) => ({
      index,
      name: item.name,
      categoryName: item.categoryName,
    })),
    extracted,
  );
  if (matches.size === 0) return;

  for (const [dishIdx, photoIdx] of matches.entries()) {
    const item = input.items[dishIdx];
    const photo = extracted[photoIdx];
    if (!item || !photo) continue;
    try {
      const made = await shrink(photo.bytes, 'dish_photo');
      const mediaId = `med_${randomUUID().replaceAll('-', '')}`;
      const path = `${input.venueId}/${mediaId}-${made.width}.webp`;
      await input.dishStorage.put(path, made.bytes, 'image/webp');
      await input.db.insert(media).values({
        id: mediaId,
        venueId: input.venueId,
        kind: 'dish_photo',
        contentType: 'image/webp',
        path,
        width: made.width,
        height: made.height,
      });
      item.photoMediaId = mediaId;
      item.photoUrl = input.dishStorage.publicUrl(path);
    } catch {
      // Skip any photo that fails to shrink or store; the dish still imports cleanly.
    }
  }
}

async function parseWebsiteText(
  text: string,
  finalUrl: string,
  sourceKind: 'jsonld' | 'embedded_json' | 'html' | 'plain',
  looksLikeSpaShell: boolean,
  aiReader?: MenuAiReader | null,
): Promise<{ items: ParsedDraftItem[]; groups: RawModifierGroup[] }> {
  // Raw webpage HTML has complex card layouts (icons, prep times, tags, split prices).
  // When Gemini/Claude is configured, let AI read the cleaned HTML text first; keep JSON-LD
  // and __NEXT_DATA__ deterministic and always fall back to regex if AI is absent or fails.
  if (sourceKind === 'html' && !looksLikeSpaShell && text.length >= 20 && aiReader?.readText) {
    try {
      const ai = await aiReader.readText(text.slice(0, 40_000), finalUrl);
      if (ai.items.length > 0) {
        return { items: ai.items, groups: ai.modifierGroups };
      }
    } catch {
      // Fall back cleanly to deterministic parsing or browser rendering instead of returning 500.
    }
  }

  const items = parsePlainTextMenu(text, finalUrl, { strict: true });
  return { items, groups: [] };
}

/**
 * Reads dishes from the chosen source (uploaded files, website link, or pasted text).
 * Spreadsheets (CSV/XLSX) and Word docs parse deterministically with AI fallback for messy
 * layouts; PDFs/images go to `aiReader` and extract embedded dish photos from PDFs.
 * Uploaded temporary files are deleted from storage right after reading.
 */
export async function readMenuSources(
  db: Db,
  venueId: string,
  input: SourceInput,
  deps: {
    storage: MediaStorage | null;
    /** Public media bucket used to store extracted PDF dish photos (defaults to `storage`). */
    dishStorage?: MediaStorage | null;
    aiReader?: MenuAiReader | null;
    browserRenderer?: BrowserRenderer | null;
    fetchWebsite?: typeof fetch;
    resolveHost?: ResolveHost;
  },
): Promise<ReadSourcesResult> {
  const rawItems: ParsedDraftItem[] = [];
  const rawGroups: RawModifierGroup[] = [];
  const fileProgress: MenuImportFileProgress[] = [];
  const dishStorage = deps.dishStorage !== undefined ? deps.dishStorage : deps.storage;

  if (input.mode === 'text') {
    const bodyText = input.text ?? '';
    const isCsv = looksLikeCsvMenu(bodyText);
    const parsed = isCsv
      ? parseCsvMenu(bodyText, 'Pasted text')
      : parsePlainTextMenu(bodyText, 'Pasted text');
    if (
      (parsed.length === 0 || (isCsv && looksIncompleteTable(parsed))) &&
      deps.aiReader?.readText
    ) {
      try {
        const ai = await deps.aiReader.readText(bodyText, 'Pasted text');
        if (ai.items.length > 0) {
          rawItems.push(...ai.items);
          rawGroups.push(...ai.modifierGroups);
          return { rawItems, rawGroups, files: fileProgress, sourceUrl: null };
        }
      } catch {
        // Fall back to deterministic rows (or empty) instead of returning 500.
      }
    }
    rawItems.push(...parsed);
    return { rawItems, rawGroups, files: fileProgress, sourceUrl: null };
  }

  if (input.mode === 'url') {
    let finalUrl: string;
    let looksLikeSpaShell = false;
    let blockedByDirectFetch = false;

    try {
      const fetched = await fetchSafeWebsiteMenu(input.url!, {
        fetchFn: deps.fetchWebsite,
        resolveHost: deps.resolveHost,
      });
      finalUrl = fetched.finalUrl;
      looksLikeSpaShell = fetched.looksLikeSpaShell;
      const parsed = await parseWebsiteText(
        fetched.text,
        fetched.finalUrl,
        fetched.sourceKind,
        fetched.looksLikeSpaShell,
        deps.aiReader,
      );
      rawItems.push(...parsed.items);
      rawGroups.push(...parsed.groups);
    } catch (err) {
      // If a site returned 401/403 to plain HTTP fetch, retry in a real browser only after SSRF check passes.
      if (err instanceof Problem && err.code === 'blocked_url' && deps.browserRenderer) {
        finalUrl = (await assertSafePublicUrl(input.url!, deps.resolveHost)).href;
        blockedByDirectFetch = true;
      } else {
        throw err;
      }
    }

    let triedBrowser = false;
    if (rawItems.length === 0 && deps.browserRenderer) {
      triedBrowser = true;
      const renderedHtml = await deps.browserRenderer.renderHtml(finalUrl);
      if (renderedHtml) {
        const extracted = extractWebsiteMenu(renderedHtml);
        const parsed = await parseWebsiteText(
          extracted.text,
          finalUrl,
          extracted.sourceKind,
          false,
          deps.aiReader,
        );
        rawItems.push(...parsed.items);
        rawGroups.push(...parsed.groups);
      }
    }

    if (rawItems.length === 0) {
      if (blockedByDirectFetch) {
        throw new Problem(
          400,
          'blocked_url',
          'That website blocked automated reading. Copy and paste the menu text instead.',
        );
      }
      if (triedBrowser) {
        throw new Problem(
          400,
          'no_dishes_found',
          'We opened that website in a browser, but could not find dishes and prices. Make sure the link goes straight to the menu page, or paste the menu text / upload a screenshot instead.',
        );
      }
      if (looksLikeSpaShell) {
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

    return { rawItems, rawGroups, files: fileProgress, sourceUrl: finalUrl };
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
      const offset = rawItems.length;
      if (file.contentType === 'text/csv') {
        const csvText = new TextDecoder('utf-8').decode(bytes);
        found = parseCsvMenu(csvText, file.filename);
        if (looksIncompleteTable(found) && deps.aiReader?.readText) {
          try {
            const ai = await deps.aiReader.readText(csvText, file.filename);
            if (ai.items.length > 0) {
              found = ai.items;
              for (const g of ai.modifierGroups) {
                rawGroups.push({
                  ...g,
                  key: `grp_${rawGroups.length + 1}`,
                  itemIndexes: g.itemIndexes.map((idx) => idx + offset),
                });
              }
            }
          } catch {
            // Keep deterministic CSV rows if AI fails.
          }
        }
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
        if (file.contentType === 'application/pdf') {
          await attachPdfDishPhotos({
            db,
            venueId,
            dishStorage,
            aiReader: deps.aiReader,
            pdfBytes: bytes,
            items: found,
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
