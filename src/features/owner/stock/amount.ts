/** Stock amounts: up to 3 decimals (0.25 kg), shown without trailing zeros. */
const format = new Intl.NumberFormat('en', { maximumFractionDigits: 3 });

export function amountText(amount: number): string {
  return format.format(amount);
}

/** What staff typed, as an amount. A comma counts as the decimal point ("1,5"). */
export function parseAmount(text: string): number | null {
  const cleaned = text.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,3})?$/.test(cleaned)) return null;
  return Number(cleaned);
}
