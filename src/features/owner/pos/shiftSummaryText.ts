import { pesewas } from '@/lib/brand';
import type { ShiftReport } from '@/lib/api/types';
import { formatMoney } from '@/lib/money';

export type CashVariance = {
  countedPesewas: number;
  diffPesewas: number;
  status: 'balanced' | 'short' | 'over';
};

/**
 * Parses a cashier's counted cash input (e.g. "1245" or "1245.50") into whole pesewas and
 * returns how far over or short the drawer is compared to expected cash. Returns null when empty
 * or invalid so the UI stays quiet until a valid number is typed.
 */
export function cashVariance(expectedPesewas: number, typed: string): CashVariance | null {
  const clean = typed.trim().replaceAll(',', '');
  if (!clean || !/^\d+(?:\.\d{1,2})?$/.test(clean)) return null;
  const countedPesewas = Math.round(Number(clean) * 100);
  const diffPesewas = countedPesewas - expectedPesewas;
  const status = diffPesewas === 0 ? 'balanced' : diffPesewas < 0 ? 'short' : 'over';
  return { countedPesewas, diffPesewas, status };
}

/**
 * Formats an end-of-shift Z-report as plain text ready for WhatsApp, Share sheet, or thermal/PDF
 * printing. All money amounts stay in integer pesewas until formatted with `formatMoney`.
 */
export function formatShiftReportText(
  report: ShiftReport,
  venueName: string,
  variance: CashVariance | null = null,
): string {
  const money = (amount: number) => formatMoney(pesewas(amount), report.currency);
  const lines: string[] = [
    `${venueName} — Shift report`,
    `Window: ${report.since.slice(0, 16).replace('T', ' ')} to ${report.until.slice(0, 16).replace('T', ' ')}`,
    '',
    `Expected cash drawer: ${money(report.expectedCashPesewas)}`,
  ];

  if (variance) {
    lines.push(`Counted cash: ${money(variance.countedPesewas)}`);
    if (variance.status === 'balanced') {
      lines.push('Drawer status: Balanced');
    } else if (variance.status === 'short') {
      lines.push(`Drawer status: Short by ${money(Math.abs(variance.diffPesewas))}`);
    } else {
      lines.push(`Drawer status: Over by ${money(variance.diffPesewas)}`);
    }
  }

  lines.push(
    '',
    'Payment breakdown:',
    `- Cash: ${money(report.expectedCashPesewas)}`,
    `- MoMo (merchant): ${money(report.momoMerchantPesewas)}`,
    `- Card machine: ${money(report.cardMachinePesewas)}`,
    `- Bank transfer: ${money(report.bankTransferPesewas)}`,
    `- Online (Paystack): ${money(report.onlinePesewas)}`,
    `Total collected: ${money(report.totalCollectedPesewas)}`,
  );

  if (report.discountsPesewas > 0) lines.push(`Discounts: ${money(report.discountsPesewas)}`);
  if (report.refundsPesewas > 0) lines.push(`Refunds: ${money(report.refundsPesewas)}`);
  if (report.unpaidCount > 0) {
    lines.push(`Open unpaid bills: ${report.unpaidCount} (${money(report.unpaidPesewas)})`);
  }
  if (report.cancelledCount > 0) {
    lines.push(`Cancelled orders: ${report.cancelledCount}`);
  }

  if (report.byCashier.length > 0) {
    lines.push('', 'By cashier:');
    for (const c of report.byCashier) {
      lines.push(
        `- ${c.firstName} (${c.role}): ${c.orders} orders · Cash ${money(c.cashPesewas)} · Total ${money(c.totalPesewas)}`,
      );
    }
  }

  return lines.join('\n');
}
