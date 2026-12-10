import type { ShiftReport } from '@/lib/api/types';
import { cashVariance, formatShiftReportText } from './shiftSummaryText';

const SAMPLE_REPORT: ShiftReport = {
  currency: 'GHS',
  since: '2026-12-10T00:00:00.000Z',
  until: '2026-12-10T22:00:00.000Z',
  expectedCashPesewas: 124_500,
  cardMachinePesewas: 42_000,
  bankTransferPesewas: 18_500,
  momoMerchantPesewas: 85_000,
  onlinePesewas: 30_000,
  totalCollectedPesewas: 300_000,
  refundsPesewas: 5_000,
  discountsPesewas: 2_500,
  unpaidCount: 2,
  unpaidPesewas: 14_000,
  cancelledCount: 1,
  byCashier: [
    {
      staffId: 'mem_1',
      firstName: 'Kofi',
      role: 'waiter',
      orders: 8,
      cashPesewas: 124_500,
      totalPesewas: 180_000,
    },
  ],
};

describe('cashVariance', () => {
  it('returns null for empty or invalid input', () => {
    expect(cashVariance(124_500, '')).toBeNull();
    expect(cashVariance(124_500, 'abc')).toBeNull();
    expect(cashVariance(124_500, '-10')).toBeNull();
    expect(cashVariance(124_500, '12.345')).toBeNull();
  });

  it('detects balanced, short, and over cash drawers in integer pesewas', () => {
    expect(cashVariance(124_500, '1,245.00')).toEqual({
      countedPesewas: 124_500,
      diffPesewas: 0,
      status: 'balanced',
    });
    expect(cashVariance(124_500, '1200')).toEqual({
      countedPesewas: 120_000,
      diffPesewas: -4_500,
      status: 'short',
    });
    expect(cashVariance(124_500, '1250.50')).toEqual({
      countedPesewas: 125_050,
      diffPesewas: 550,
      status: 'over',
    });
  });
});

describe('formatShiftReportText', () => {
  it('includes drawer variance, payment breakdown, and cashier lines', () => {
    const variance = cashVariance(SAMPLE_REPORT.expectedCashPesewas, '1200');
    const text = formatShiftReportText(SAMPLE_REPORT, "Mama's Kitchen", variance);
    expect(text).toContain("Mama's Kitchen — Shift report");
    expect(text).toContain('Expected cash drawer: GH₵1,245');
    expect(text).toContain('Counted cash: GH₵1,200');
    expect(text).toContain('Drawer status: Short by GH₵45');
    expect(text).toContain('- MoMo (merchant): GH₵850');
    expect(text).toContain('Total collected: GH₵3,000');
    expect(text).toContain('Open unpaid bills: 2 (GH₵140)');
    expect(text).toContain('- Kofi (waiter): 8 orders');
  });
});
