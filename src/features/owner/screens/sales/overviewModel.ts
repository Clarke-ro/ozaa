import type { SalesReport } from '@/lib/api/types';
import { formatWhen, parseWhen } from '../../desk/noticeForm';

type Day = { date: string; pesewas: number };
type Item = SalesReport['topItems'][number];
type Window = { since: string; until?: string };

/** Twelve totals, January first, from the days of `year` (YYYY-MM-DD dates). */
export function monthTotals(days: readonly Day[], year: number): number[] {
  const months = Array.from({ length: 12 }, () => 0);
  for (const day of days) {
    if (Number(day.date.slice(0, 4)) !== year) continue;
    const m = Number(day.date.slice(5, 7)) - 1;
    months[m] = (months[m] ?? 0) + day.pesewas;
  }
  return months;
}

/**
 * Whole percents of the total that always add up to 100 (largest remainder): plain rounding
 * can show 33 + 33 + 33, which reads as a mistake on a donut's legend.
 */
export function shares(values: readonly number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0) return values.map(() => 0);
  const exact = values.map((v) => (v / total) * 100);
  const left = 100 - exact.reduce((sum, v) => sum + Math.floor(v), 0);
  const order = exact
    .map((v, i) => ({ i, rest: v - Math.floor(v) }))
    .sort((a, b) => b.rest - a.rest)
    .map((o) => o.i);
  return exact.map((v, i) => Math.floor(v) + (order.indexOf(i) < left ? 1 : 0));
}

export type DishPart = { name: string | null; pesewas: number; percent: number };

/**
 * The donut's parts: the dishes that took the most money, then everything else as one part
 * (name null, shown as "Others"). Others is the total minus the top dishes, so the ring is the
 * whole period's sales, not only the five dishes the report lists.
 */
export function dishParts(items: readonly Item[], totalPesewas: number, shown = 4): DishPart[] {
  const top = [...items].sort((a, b) => b.pesewas - a.pesewas).slice(0, shown);
  const rest = Math.max(0, totalPesewas - top.reduce((sum, d) => sum + d.pesewas, 0));
  const parts: { name: string | null; pesewas: number }[] = [
    ...top.map((d) => ({ name: d.name, pesewas: d.pesewas })),
    ...(rest > 0 ? [{ name: null, pesewas: rest }] : []),
  ];
  const percents = shares(parts.map((p) => p.pesewas));
  return parts.map((p, i) => ({ ...p, percent: percents[i] ?? 0 }));
}

/** Midnight on 1 January of `year` in the venue's zone. */
function newYear(year: number, timeZone: string): string {
  const parsed = parseWhen(`${year}-01-01 00:00`, timeZone);
  return parsed.ok && parsed.iso ? parsed.iso : `${year}-01-01T00:00:00.000Z`;
}

/**
 * The window for Sales overview's year, and the one to compare it with. This year runs to now
 * and is compared with the same days of last year, so the weeks still to come don't look like
 * a drop. A past year is taken whole.
 */
export function yearWindows(
  year: number,
  now: number,
  timeZone: string,
): { current: Window; before: Window & { until: string } } {
  const thisYear = Number(formatWhen(new Date(now).toISOString(), timeZone).slice(0, 4));
  if (year >= thisYear) {
    const lastYear = new Date(now);
    lastYear.setUTCFullYear(lastYear.getUTCFullYear() - 1);
    return {
      current: { since: newYear(year, timeZone) },
      before: { since: newYear(year - 1, timeZone), until: lastYear.toISOString() },
    };
  }
  return {
    current: { since: newYear(year, timeZone), until: newYear(year + 1, timeZone) },
    before: { since: newYear(year - 1, timeZone), until: newYear(year, timeZone) },
  };
}
