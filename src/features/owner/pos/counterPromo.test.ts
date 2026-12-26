import type { FloorTable, MenuItem, Promo } from '@/lib/api/types';
import type { DraftLine } from '../desk/manualOrder';
import { normalizePromoCode, openTabPesewasFor, previewCounterPromo } from './counterPromo';

const JOLLOF: MenuItem = {
  id: 'itm_jollof',
  categoryId: 'cat_mains',
  name: { en: 'Jollof & Chicken' },
  description: { en: '' },
  pricePesewas: 6_500,
  photo: null,
  available: true,
  dietary: [],
  allergens: [],
  badges: [],
  modifierGroups: [],
};

const LUNCH10: Promo = {
  id: 'prm_1',
  name: 'Lunch 10% off',
  kind: 'percent_off',
  percent: 10,
  appliesTo: 'order',
  channel: 'all',
  code: 'LUNCH10',
  enabled: true,
  state: 'running',
  usageCount: 0,
  createdAt: '2026-12-01T00:00:00Z',
};

const DRAFT: DraftLine[] = [{ key: 'itm_jollof', item: JOLLOF, quantity: 2, picks: {} }];

describe('normalizePromoCode', () => {
  it('uppercases valid codes and rejects malformed or short input', () => {
    expect(normalizePromoCode('  lunch10 ')).toBe('LUNCH10');
    expect(normalizePromoCode('ab')).toBeNull();
    expect(normalizePromoCode('BAD CODE!')).toBeNull();
  });
});

describe('previewCounterPromo', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');

  it('computes live discount and net total when a valid promo code matches', () => {
    expect(previewCounterPromo([LUNCH10], DRAFT, 'LUNCH10', now, 'Africa/Accra')).toEqual({
      subtotalPesewas: 13_000,
      discountPesewas: 1_300,
      totalPesewas: 11_700,
      appliedName: 'Lunch 10% off',
      invalidCode: false,
    });
  });

  it('flags an unknown code without lowering the total', () => {
    expect(previewCounterPromo([LUNCH10], DRAFT, 'NOPE99', now, 'Africa/Accra')).toEqual({
      subtotalPesewas: 13_000,
      discountPesewas: 0,
      totalPesewas: 13_000,
      appliedName: null,
      invalidCode: true,
    });
  });

  it('respects channel-scoped promos for online pickup/delivery vs table orders', () => {
    const onlineOnly: Promo = { ...LUNCH10, id: 'prm_online', code: 'ONLINE20', percent: 20, channel: 'online' };
    const tableOnly: Promo = { ...LUNCH10, id: 'prm_table', code: 'TABLE10', percent: 10, channel: 'table' };

    expect(previewCounterPromo([onlineOnly], DRAFT, 'ONLINE20', now, 'Africa/Accra', 'online')).toEqual({
      subtotalPesewas: 13_000,
      discountPesewas: 2_600,
      totalPesewas: 10_400,
      appliedName: 'Lunch 10% off',
      invalidCode: false,
    });
    expect(previewCounterPromo([tableOnly], DRAFT, 'TABLE10', now, 'Africa/Accra', 'online')).toEqual({
      subtotalPesewas: 13_000,
      discountPesewas: 0,
      totalPesewas: 13_000,
      appliedName: null,
      invalidCode: true,
    });
  });
});

describe('openTabPesewasFor', () => {
  const floor: FloorTable[] = [
    {
      id: 't1',
      code: '4',
      label: 'Table 4',
      status: 'ordered',
      billPesewas: 18_000,
      paymentStatus: 'unpaid',
    },
    {
      id: 't2',
      code: '5',
      label: 'Table 5',
      status: 'seated',
      billPesewas: 12_000,
      paymentStatus: 'paid',
    },
    {
      id: 't3',
      code: '6',
      label: 'Table 6',
      status: 'free',
      billPesewas: null,
      paymentStatus: null,
    },
  ];

  it('returns open bill amount only for tables with unpaid balances', () => {
    expect(openTabPesewasFor(floor, '4')).toBe(18_000);
    expect(openTabPesewasFor(floor, '5')).toBeNull();
    expect(openTabPesewasFor(floor, '6')).toBeNull();
    expect(openTabPesewasFor(floor, null)).toBeNull();
  });
});
