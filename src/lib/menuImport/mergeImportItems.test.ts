import type { Menu, MenuImportItem, MenuImportModifierGroup } from '@/lib/api/types';
import {
  buildApplyPayload,
  canApplyImport,
  matchExistingDuplicates,
  summarizeImport,
} from './mergeImportItems';

const sampleItem = (overrides: Partial<MenuImportItem> = {}): MenuImportItem => ({
  key: 'imp_1',
  categoryName: 'Mains',
  name: 'Jollof Rice',
  description: null,
  pricePesewas: 6500,
  dietary: [],
  modifierGroupKeys: [],
  confidence: 'high',
  flagReason: null,
  duplicateOfItemId: null,
  mergeAction: 'create',
  sourceRef: null,
  selected: true,
  ...overrides,
});

const existingMenu = {
  venueId: 'ven_mamas',
  updatedAt: '2026-12-19T10:00:00Z',
  categories: [{ id: 'cat_1', name: { en: 'Mains' }, position: 0 }],
  items: [
    {
      id: 'itm_jollof',
      categoryId: 'cat_1',
      name: { en: 'Jollof Rice!' },
      description: { en: 'Smoky' },
      pricePesewas: 6000,
      available: true,
      dietary: [],
      badges: [],
      modifierGroups: [],
    },
  ],
} as unknown as Menu;

describe('mergeImportItems', () => {
  it('detects existing menu duplicates ignoring punctuation and case', () => {
    const matched = matchExistingDuplicates(
      [
        sampleItem({ key: 'a', name: 'jollof rice' }),
        sampleItem({ key: 'b', name: 'Waakye Special' }),
      ],
      existingMenu,
    );
    expect(matched[0]?.duplicateOfItemId).toBe('itm_jollof');
    expect(matched[0]?.mergeAction).toBe('update');
    expect(matched[1]?.duplicateOfItemId).toBeNull();
    expect(matched[1]?.mergeAction).toBe('create');
  });

  it('summarizes counts across categories, flags, duplicates, and shared add-ons', () => {
    const items = [
      sampleItem({ key: 'a', categoryName: 'Mains', confidence: 'low', flagReason: 'Blurry' }),
      sampleItem({
        key: 'b',
        categoryName: 'Mains',
        duplicateOfItemId: 'itm_jollof',
        mergeAction: 'update',
      }),
      sampleItem({ key: 'c', categoryName: 'Drinks' }),
    ];
    const groups: MenuImportModifierGroup[] = [
      {
        key: 'mg_1',
        name: 'Spice level',
        min: 0,
        max: 1,
        options: [{ name: 'Mild', pricePesewas: 0 }],
        existingGroupId: null,
        itemKeys: ['a'],
      },
    ];
    expect(summarizeImport(items, groups)).toEqual({
      totalItems: 3,
      categoriesCount: 2,
      flaggedCount: 1,
      duplicatesCount: 1,
      modifierGroupsCount: 1,
    });
  });

  it('blocks applying when an active selected item still has a missing price', () => {
    const missingPrice = sampleItem({ pricePesewas: null, confidence: 'low' });
    expect(canApplyImport([missingPrice])).toEqual({
      ok: false,
      reason: 'missing_price',
      missingPriceCount: 1,
    });
    expect(canApplyImport([{ ...missingPrice, selected: false }])).toEqual({
      ok: false,
      reason: 'none_selected',
      missingPriceCount: 0,
    });
    expect(canApplyImport([sampleItem()])).toEqual({
      ok: true,
      reason: null,
      missingPriceCount: 0,
    });
  });

  it('builds an apply payload containing only selected non-skipped items and used modifier groups', () => {
    const items = [
      sampleItem({ key: 'a', modifierGroupKeys: ['mg_1'] }),
      sampleItem({ key: 'b', selected: false }),
      sampleItem({ key: 'c', mergeAction: 'skip' }),
    ];
    const groups: MenuImportModifierGroup[] = [
      {
        key: 'mg_1',
        name: 'Spice level',
        min: 0,
        max: 1,
        options: [{ name: 'Hot', pricePesewas: 0 }],
        existingGroupId: null,
        itemKeys: ['a'],
      },
      {
        key: 'mg_unused',
        name: 'Unused',
        min: 0,
        max: 1,
        options: [{ name: 'X', pricePesewas: 0 }],
        existingGroupId: null,
        itemKeys: ['b'],
      },
    ];
    const payload = buildApplyPayload(items, groups, [{ questionId: 'q1', optionId: 'ghs' }]);
    expect(payload.items).toHaveLength(1);
    expect(payload.items[0]?.key).toBe('a');
    expect(payload.modifierGroups).toHaveLength(1);
    expect(payload.modifierGroups?.[0]?.key).toBe('mg_1');
    expect(payload.questionAnswers).toEqual([{ questionId: 'q1', optionId: 'ghs' }]);
  });
});
