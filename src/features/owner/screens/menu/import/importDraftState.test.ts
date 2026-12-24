import type { MenuImportItem } from '@/lib/api/types';
import {
  cycleMergeAction,
  formatPesewasInput,
  manualRowsToText,
  normalizeWebsiteUrl,
  parsePesewasInput,
  updateDraftItemPrice,
} from './importDraftState';

const baseItem = (overrides: Partial<MenuImportItem> = {}): MenuImportItem => ({
  key: 'imp_1',
  categoryName: 'Mains',
  name: 'Jollof Rice',
  description: null,
  pricePesewas: null,
  dietary: [],
  modifierGroupKeys: [],
  confidence: 'low',
  flagReason: 'Price missing',
  duplicateOfItemId: null,
  mergeAction: 'create',
  sourceRef: null,
  selected: true,
  ...overrides,
});

describe('importDraftState', () => {
  it('formats and parses decimal currency input to integer pesewas cleanly', () => {
    expect(formatPesewasInput(null)).toBe('');
    expect(formatPesewasInput(6500)).toBe('65');
    expect(formatPesewasInput(4550)).toBe('45.50');

    expect(parsePesewasInput('')).toBeNull();
    expect(parsePesewasInput('  ')).toBeNull();
    expect(parsePesewasInput('65')).toBe(6500);
    expect(parsePesewasInput('45.5')).toBe(4550);
    expect(parsePesewasInput('abc')).toBeNull();
  });

  it('clears low-confidence missing-price flag once the owner enters a valid price', () => {
    const fixed = updateDraftItemPrice(baseItem(), '140');
    expect(fixed.pricePesewas).toBe(14000);
    expect(fixed.confidence).toBe('high');
    expect(fixed.flagReason).toBeNull();

    const cleared = updateDraftItemPrice(fixed, '');
    expect(cleared.pricePesewas).toBeNull();
    expect(cleared.confidence).toBe('low');
  });

  it('cycles merge actions properly for duplicate vs brand-new items', () => {
    expect(cycleMergeAction('create', false)).toBe('skip');
    expect(cycleMergeAction('skip', false)).toBe('create');
    expect(cycleMergeAction('update', true)).toBe('create');
    expect(cycleMergeAction('create', true)).toBe('skip');
    expect(cycleMergeAction('skip', true)).toBe('update');
  });

  it('converts quick manual grid rows into deterministic CSV text', () => {
    const csv = manualRowsToText([
      { id: '1', category: 'Mains', name: 'Jollof & Chicken', price: '65' },
      { id: '2', category: 'Drinks', name: 'Sobolo', price: '15.50' },
      { id: '3', category: 'Mains', name: '   ', price: '20' },
    ]);
    expect(csv).toContain('Category,Name,Price');
    expect(csv).toContain('"Mains","Jollof & Chicken",65');
    expect(csv).toContain('"Drinks","Sobolo",15.50');
    expect(csv).not.toContain('20');
  });

  it('normalizes bare domains and http links to https while rejecting invalid strings', () => {
    expect(normalizeWebsiteUrl('bistro.com/menu')).toBe('https://bistro.com/menu');
    expect(normalizeWebsiteUrl('http://bistro.com/menu')).toBe('https://bistro.com/menu');
    expect(normalizeWebsiteUrl('https://bistro.com/menu')).toBe('https://bistro.com/menu');
    expect(normalizeWebsiteUrl('not a url')).toBeNull();
    expect(normalizeWebsiteUrl('localhost/menu')).toBeNull();
  });
});
