import type {
  Menu,
  MenuImportApplyRequest,
  MenuImportItem,
  MenuImportJob,
  MenuImportModifierGroup,
} from '@/lib/api/types';

function normalizeDishName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Matches incoming imported dishes against existing menu items so owners merge cleanly instead of duplicating. */
export function matchExistingDuplicates(
  items: readonly MenuImportItem[],
  existingMenu: Pick<Menu, 'items'> | null | undefined,
): MenuImportItem[] {
  const existingByName = new Map<string, string>();
  for (const existing of existingMenu?.items ?? []) {
    const normalized = normalizeDishName(existing.name.en);
    if (normalized) existingByName.set(normalized, existing.id);
  }

  return items.map((item) => {
    const matchId = existingByName.get(normalizeDishName(item.name)) ?? null;
    return {
      ...item,
      duplicateOfItemId: matchId,
      mergeAction: matchId ? 'update' : item.mergeAction === 'skip' ? 'skip' : 'create',
    };
  });
}

/** Computes summary counters for the Review & Merge header and chips. */
export function summarizeImport(
  items: readonly MenuImportItem[],
  modifierGroups: readonly MenuImportModifierGroup[],
): MenuImportJob['summary'] {
  const categories = new Set<string>();
  let flaggedCount = 0;
  let duplicatesCount = 0;

  for (const item of items) {
    categories.add(item.categoryName.trim().toLowerCase());
    if (item.confidence !== 'high' || item.pricePesewas === null) flaggedCount += 1;
    if (item.duplicateOfItemId) duplicatesCount += 1;
  }

  return {
    totalItems: items.length,
    categoriesCount: categories.size,
    flaggedCount,
    duplicatesCount,
    modifierGroupsCount: modifierGroups.length,
  };
}

export type ApplyCheck =
  | { ok: true; reason: null; missingPriceCount: 0 }
  | { ok: false; reason: 'none_selected' | 'missing_price'; missingPriceCount: number };

/** Ensures at least one item will be saved and no active item is missing a valid price. */
export function canApplyImport(items: readonly MenuImportItem[]): ApplyCheck {
  const active = items.filter((item) => item.selected && item.mergeAction !== 'skip');
  if (active.length === 0) {
    return { ok: false, reason: 'none_selected', missingPriceCount: 0 };
  }
  const missingPriceCount = active.filter((item) => item.pricePesewas === null).length;
  if (missingPriceCount > 0) {
    return { ok: false, reason: 'missing_price', missingPriceCount };
  }
  return { ok: true, reason: null, missingPriceCount: 0 };
}

/** Builds the strict API request payload from the edited Review state. */
export function buildApplyPayload(
  items: readonly MenuImportItem[],
  modifierGroups: readonly MenuImportModifierGroup[],
  questionAnswers: { questionId: string; optionId: string }[] = [],
): MenuImportApplyRequest {
  const active = items.filter(
    (item) => item.selected && item.mergeAction !== 'skip' && item.pricePesewas !== null,
  );
  const usedGroupKeys = new Set<string>();
  for (const item of active) {
    for (const key of item.modifierGroupKeys) usedGroupKeys.add(key);
  }

  return {
    items: active.map((item) => ({
      key: item.key,
      categoryName: item.categoryName.trim(),
      name: item.name.trim(),
      description: item.description?.trim() ? item.description.trim() : null,
      pricePesewas: item.pricePesewas!,
      dietary: item.dietary,
      ...(item.allergens && item.allergens.length > 0 ? { allergens: item.allergens } : {}),
      ...(item.photoMediaId ? { photoMediaId: item.photoMediaId } : {}),
      modifierGroupKeys: item.modifierGroupKeys,
      duplicateOfItemId: item.duplicateOfItemId,
      mergeAction: item.mergeAction,
    })),
    modifierGroups: modifierGroups
      .filter((group) => usedGroupKeys.has(group.key))
      .map((group) => ({
        key: group.key,
        name: group.name,
        min: group.min,
        max: group.max,
        options: group.options,
        existingGroupId: group.existingGroupId,
      })),
    questionAnswers,
  };
}
