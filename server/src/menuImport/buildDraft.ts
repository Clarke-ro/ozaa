import type {
  MenuImportItem,
  MenuImportModifierGroup,
  MenuImportQuestion,
} from '../shared/types.ts';
import type { ParsedDraftItem } from './textParser.ts';

export type RawModifierGroup = {
  key: string;
  name: string;
  min: number;
  max: number;
  options: { name: string; pricePesewas: number }[];
  itemIndexes: number[];
};

export type DraftSummary = {
  totalItems: number;
  categoriesCount: number;
  flaggedCount: number;
  duplicatesCount: number;
  modifierGroupsCount: number;
};

/** Normalizes dish/group names so "Jollof & Chicken" matches "jollof and chicken". */
export function normalizeMenuName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function buildImportDraft(input: {
  rawItems: ParsedDraftItem[];
  existingItems: { id: string; name: string; pricePesewas: number }[];
  existingGroups: { id: string; name: string }[];
  rawGroups?: RawModifierGroup[];
  questions?: MenuImportQuestion[];
}): {
  items: MenuImportItem[];
  modifierGroups: MenuImportModifierGroup[];
  questions: MenuImportQuestion[];
  summary: DraftSummary;
} {
  const existingByName = new Map(
    input.existingItems.map((item) => [normalizeMenuName(item.name), item]),
  );
  const existingGroupByName = new Map(
    input.existingGroups.map((g) => [normalizeMenuName(g.name), g.id]),
  );

  // Deduplicate exact repeats within the same import batch and cap at 400 items (contract max).
  const capped = input.rawItems.slice(0, 400);
  const itemKeys = capped.map((_, idx) => `imp_i${idx + 1}`);

  const itemGroupMap = new Map<string, string[]>();
  const modifierGroups: MenuImportModifierGroup[] = (input.rawGroups ?? [])
    .slice(0, 40)
    .filter((g) => g.options.length > 0 && g.name.trim().length > 0)
    .map((g, idx) => {
      const key = g.key || `grp_${idx + 1}`;
      const matchedKeys = g.itemIndexes
        .map((i) => itemKeys[i])
        .filter((k): k is string => Boolean(k));
      for (const ik of matchedKeys) {
        const list = itemGroupMap.get(ik) ?? [];
        if (!list.includes(key)) list.push(key);
        itemGroupMap.set(ik, list);
      }
      return {
        key,
        name: g.name.trim().slice(0, 80),
        min: Math.max(0, Math.min(80, g.min)),
        max: Math.max(1, Math.min(80, Math.max(g.min, g.max))),
        options: g.options.slice(0, 80).map((o) => ({
          name: o.name.trim().slice(0, 80),
          pricePesewas: Math.max(0, Math.round(o.pricePesewas)),
        })),
        existingGroupId: existingGroupByName.get(normalizeMenuName(g.name)) ?? null,
        itemKeys: matchedKeys,
      };
    });

  const items: MenuImportItem[] = capped.map((raw, idx) => {
    const key = itemKeys[idx]!;
    const dup = existingByName.get(normalizeMenuName(raw.name)) ?? null;
    const confidence = raw.pricePesewas === null ? 'low' : raw.confidence;
    const flagReason = raw.flagReason ?? (raw.pricePesewas === null ? 'Price was missing' : null);

    return {
      key,
      categoryName: raw.categoryName.trim().slice(0, 60) || 'Menu',
      name: raw.name.trim().slice(0, 100),
      description: raw.description?.trim().slice(0, 400) || null,
      pricePesewas: raw.pricePesewas,
      dietary: raw.dietary ?? [],
      ...(raw.allergens && raw.allergens.length > 0 ? { allergens: raw.allergens } : {}),
      ...(raw.photoMediaId ? { photoMediaId: raw.photoMediaId } : {}),
      ...(raw.photoUrl ? { photoUrl: raw.photoUrl } : {}),
      modifierGroupKeys: itemGroupMap.get(key) ?? [],
      confidence,
      flagReason,
      duplicateOfItemId: dup?.id ?? null,
      mergeAction: dup ? 'skip' : 'create',
      sourceRef: raw.sourceRef ?? null,
      selected: !dup,
    };
  });

  const categories = new Set(items.map((i) => normalizeMenuName(i.categoryName)));
  const summary: DraftSummary = {
    totalItems: items.length,
    categoriesCount: categories.size,
    flaggedCount: items.filter((i) => i.confidence !== 'high' || i.pricePesewas === null).length,
    duplicatesCount: items.filter((i) => i.duplicateOfItemId !== null).length,
    modifierGroupsCount: modifierGroups.length,
  };

  return {
    items,
    modifierGroups,
    questions: (input.questions ?? []).slice(0, 10),
    summary,
  };
}
