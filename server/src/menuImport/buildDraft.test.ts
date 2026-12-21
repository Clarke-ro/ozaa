import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildImportDraft } from './buildDraft.ts';

test('buildImportDraft matches existing dishes as skip by default, flags missing prices and computes summary', () => {
  const draft = buildImportDraft({
    rawItems: [
      {
        categoryName: 'Mains',
        name: 'Jollof & Chicken',
        description: 'Smoky party jollof',
        pricePesewas: 7000,
        confidence: 'high',
        flagReason: null,
        sourceRef: 'menu.csv',
      },
      {
        categoryName: 'Mains',
        name: 'Banku & Tilapia',
        description: null,
        pricePesewas: null,
        confidence: 'low',
        flagReason: 'Price was missing',
        sourceRef: 'menu.csv',
      },
      {
        categoryName: 'Drinks',
        name: 'Sobolo',
        description: 'Hibiscus & ginger',
        pricePesewas: 1500,
        confidence: 'high',
        flagReason: null,
        sourceRef: 'menu.csv',
      },
    ],
    existingItems: [{ id: 'itm_jollof', name: 'Jollof and Chicken', pricePesewas: 6500 }],
    existingGroups: [{ id: 'mg_spice', name: 'Spice level' }],
    rawGroups: [
      {
        key: 'grp_spice',
        name: 'Spice level',
        min: 0,
        max: 1,
        options: [
          { name: 'Mild', pricePesewas: 0 },
          { name: 'Hot', pricePesewas: 0 },
        ],
        itemIndexes: [0, 1],
      },
    ],
  });

  assert.equal(draft.items.length, 3);
  // Existing dish matched by normalized name -> skip & unselected by default.
  assert.equal(draft.items[0]?.duplicateOfItemId, 'itm_jollof');
  assert.equal(draft.items[0]?.mergeAction, 'skip');
  assert.equal(draft.items[0]?.selected, false);
  // Missing price -> low confidence, create, selected.
  assert.equal(draft.items[1]?.pricePesewas, null);
  assert.equal(draft.items[1]?.confidence, 'low');
  assert.equal(draft.items[1]?.mergeAction, 'create');
  // Matched existing add-on group by name.
  assert.equal(draft.modifierGroups[0]?.existingGroupId, 'mg_spice');
  assert.deepEqual(draft.modifierGroups[0]?.itemKeys, ['imp_i1', 'imp_i2']);
  assert.deepEqual(draft.items[0]?.modifierGroupKeys, ['grp_spice']);
  assert.deepEqual(draft.summary, {
    totalItems: 3,
    categoriesCount: 2,
    flaggedCount: 1,
    duplicatesCount: 1,
    modifierGroupsCount: 1,
  });
});
