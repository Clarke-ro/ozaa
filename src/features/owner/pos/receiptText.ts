import type { Order } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';

/** Every word on the receipt, from the copy file, so this stays free of English. */
export type ReceiptWords = {
  tin: (tin: string) => string;
  order: (number: number, when: string) => string;
  total: string;
  change: string;
  paidBy: (method: string) => string;
  footer: string;
};

/**
 * The receipt as plain text, for WhatsApp or any app the phone shares to. Amounts are the
 * server's (the order it saved), never the register's estimate. Cash shows what was handed over
 * and the change; other methods say how it was paid.
 */
export function receiptText(input: {
  venue: string;
  tin: string | null;
  order: Pick<Order, 'number' | 'createdAt' | 'totalPesewas' | 'lines'>;
  method: string;
  /** Cash handed over, or null when not paid in cash. */
  tenderedPesewas: number | null;
  currency: string;
  timeZone: string;
  words: ReceiptWords;
}): string {
  const { order, currency, words } = input;
  const money = (amount: number) => formatMoney(pesewas(amount), currency);
  const when = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: input.timeZone,
  }).format(new Date(order.createdAt));
  const dishes = order.lines.map((line) => {
    const extras = (line.modifiers ?? []).map((m) => m.name).join(', ');
    return `${line.quantity} × ${line.name}${extras ? ` (${extras})` : ''}  ${money(line.totalPesewas)}`;
  });
  const paid =
    input.tenderedPesewas === null
      ? [words.paidBy(input.method)]
      : [
          `${input.method}  ${money(input.tenderedPesewas)}`,
          `${words.change}  ${money(input.tenderedPesewas - order.totalPesewas)}`,
        ];
  return [
    input.venue,
    ...(input.tin ? [words.tin(input.tin)] : []),
    words.order(order.number, when),
    '',
    ...dishes,
    '',
    `${words.total}  ${money(order.totalPesewas)}`,
    ...paid,
    '',
    words.footer,
  ].join('\n');
}
