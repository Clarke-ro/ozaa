import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { menuCategories, menuImports, menuItems, modifierGroups } from '../db/schema.ts';
import { itemRow } from '../db/seedSamples.ts';
import { Problem } from '../http/problem.ts';
import { imageFor } from '../media/images.ts';
import type { MediaStorage } from '../media/storage.ts';
import type {
  Image,
  MenuImportApplyRequest,
  MenuImportApplyResult,
  MenuItem,
} from '../shared/types.ts';
import { itemFromRow } from '../venues/venueData.ts';
import { normalizeMenuName } from './buildDraft.ts';
import { inferCategoryKind } from './textParser.ts';

/**
 * Applies a confirmed menu import draft into a venue's live menu inside one Postgres transaction.
 * Creates missing categories and shared add-on groups, inserts new dishes, updates matched dishes,
 * attaches any extracted dish photos and allergens, and marks the import job as `applied`.
 */
export async function applyMenuImport(
  db: Db,
  venueId: string,
  importId: string,
  input: MenuImportApplyRequest,
  now: number,
  storage: MediaStorage | null = null,
): Promise<MenuImportApplyResult> {
  // Pre-resolve any extracted dish photo media IDs before opening the transaction.
  const photoByMediaId = new Map<string, Image>();
  if (storage) {
    const mediaIds = Array.from(
      new Set(
        input.items
          .filter((d) => d.mergeAction !== 'skip' && d.photoMediaId)
          .map((d) => d.photoMediaId!),
      ),
    );
    for (const mediaId of mediaIds) {
      const img = await imageFor(db, storage, venueId, mediaId).catch(() => null);
      if (img) photoByMediaId.set(mediaId, img);
    }
  }

  return db.transaction(async (tx) => {
    const [job] = await tx
      .select()
      .from(menuImports)
      .where(and(eq(menuImports.id, importId), eq(menuImports.venueId, venueId)));
    if (!job) throw new Problem(404, 'import_not_found', 'We could not find that menu import.');
    if (job.status === 'applied') {
      throw new Problem(409, 'already_applied', 'This menu import has already been saved.');
    }
    if (job.status !== 'ready') {
      throw new Problem(409, 'import_not_ready', 'This menu import is not ready to save yet.');
    }

    const existingCats = await tx
      .select()
      .from(menuCategories)
      .where(eq(menuCategories.venueId, venueId));
    const catByNorm = new Map(
      existingCats.map((c) => [normalizeMenuName((c.name as { en: string }).en), c.id]),
    );
    let nextCatPos = existingCats.reduce((max, c) => Math.max(max, c.position + 1), 0);
    let categoriesCreated = 0;

    const ensureCategory = async (rawName: string): Promise<string> => {
      const label = rawName.trim().slice(0, 60) || 'Menu';
      const norm = normalizeMenuName(label);
      const found = catByNorm.get(norm);
      if (found) return found;
      const id = `cat_${randomUUID().replaceAll('-', '')}`;
      await tx.insert(menuCategories).values({
        id,
        venueId,
        name: { en: label },
        kind: inferCategoryKind(label),
        position: nextCatPos,
      });
      nextCatPos += 1;
      categoriesCreated += 1;
      catByNorm.set(norm, id);
      return id;
    };

    const existingGroups = await tx
      .select({ id: modifierGroups.id })
      .from(modifierGroups)
      .where(eq(modifierGroups.venueId, venueId));
    const existingGroupIds = new Set(existingGroups.map((g) => g.id));
    const groupKeyToId = new Map<string, string>();
    let modifierGroupsCreated = 0;

    for (const group of input.modifierGroups ?? []) {
      if (group.existingGroupId && existingGroupIds.has(group.existingGroupId)) {
        groupKeyToId.set(group.key, group.existingGroupId);
        continue;
      }
      const id = `mg_${randomUUID().replaceAll('-', '')}`;
      const min = Math.max(0, Math.min(group.min, group.options.length));
      const max = Math.max(min, Math.min(group.max, group.options.length));
      await tx.insert(modifierGroups).values({
        id,
        venueId,
        name: { en: group.name.trim().slice(0, 80) },
        min,
        max: Math.max(1, max),
        options: group.options.map((opt) => ({
          id: `mo_${randomUUID().replaceAll('-', '')}`,
          name: { en: opt.name.trim().slice(0, 80) },
          pricePesewas: opt.pricePesewas,
        })),
      });
      existingGroupIds.add(id);
      groupKeyToId.set(group.key, id);
      modifierGroupsCreated += 1;
    }

    const existingItemRows = await tx
      .select()
      .from(menuItems)
      .where(and(eq(menuItems.venueId, venueId), isNull(menuItems.deletedAt)));
    const existingById = new Map(existingItemRows.map((row) => [row.id, row]));
    const posByCat = new Map<string, number>();
    for (const row of existingItemRows) {
      const cur = posByCat.get(row.categoryId) ?? 0;
      posByCat.set(row.categoryId, Math.max(cur, (row.position ?? 0) + 1));
    }

    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const createdItemIds: string[] = [];

    for (const draft of input.items) {
      if (draft.mergeAction === 'skip') {
        skippedCount += 1;
        continue;
      }

      const categoryId = await ensureCategory(draft.categoryName);
      const linkedGroupIds = (draft.modifierGroupKeys ?? [])
        .map((k) => groupKeyToId.get(k))
        .filter((id): id is string => Boolean(id));
      const resolvedPhoto = draft.photoMediaId
        ? (photoByMediaId.get(draft.photoMediaId) ?? null)
        : null;

      if (draft.mergeAction === 'update' && draft.duplicateOfItemId) {
        const currentRow = existingById.get(draft.duplicateOfItemId);
        if (currentRow) {
          const current = itemFromRow(currentRow);
          const mergedGroupIds = Array.from(
            new Set([...(current.modifierGroupIds ?? []), ...linkedGroupIds]),
          );
          // Clear sale price if the new regular price drops to or below the existing sale price.
          const salePricePesewas =
            current.salePricePesewas != null && current.salePricePesewas < draft.pricePesewas
              ? current.salePricePesewas
              : undefined;
          const updated: MenuItem = {
            ...current,
            categoryId,
            name: { ...current.name, en: draft.name.trim().slice(0, 100) },
            description:
              draft.description !== undefined
                ? { ...current.description, en: (draft.description ?? '').trim().slice(0, 400) }
                : current.description,
            pricePesewas: draft.pricePesewas,
            salePricePesewas,
            photo: current.photo ?? resolvedPhoto,
            dietary: draft.dietary ?? current.dietary,
            allergens:
              draft.allergens && draft.allergens.length > 0 ? draft.allergens : current.allergens,
            modifierGroupIds: mergedGroupIds,
          };
          const { id: _id, venueId: _v, ...values } = itemRow(venueId, updated);
          await tx
            .update(menuItems)
            .set(values)
            .where(and(eq(menuItems.id, current.id), eq(menuItems.venueId, venueId)));
          updatedCount += 1;
          continue;
        }
      }

      const id = `itm_${randomUUID().replaceAll('-', '')}`;
      const pos = posByCat.get(categoryId) ?? 0;
      posByCat.set(categoryId, pos + 1);
      const created: MenuItem = {
        id,
        categoryId,
        name: { en: draft.name.trim().slice(0, 100) },
        description: { en: (draft.description ?? '').trim().slice(0, 400) },
        pricePesewas: draft.pricePesewas,
        photo: resolvedPhoto,
        available: true,
        dietary: draft.dietary ?? [],
        badges: [],
        allergens: draft.allergens ?? [],
        modifierGroups: [],
        modifierGroupIds: linkedGroupIds,
        position: pos,
      } as unknown as MenuItem;
      await tx.insert(menuItems).values(itemRow(venueId, created));
      createdItemIds.push(id);
      createdCount += 1;
    }

    await tx
      .update(menuImports)
      .set({
        status: 'applied',
        progressPercent: 100,
        statusText: 'Saved to menu',
        updatedAt: new Date(now),
      })
      .where(and(eq(menuImports.id, importId), eq(menuImports.venueId, venueId)));

    return {
      importId,
      createdCount,
      updatedCount,
      skippedCount,
      categoriesCreated,
      modifierGroupsCreated,
      createdItemIds,
    };
  });
}
