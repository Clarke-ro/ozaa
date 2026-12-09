import type { Table, TablePatch } from '@/lib/api/types';

/** The Edit table sheet: name, area and seats, as typed. */
export type TableDraft = { label: string; area: string; seats: string };

type Field = 'label' | 'area' | 'seats';
export type TableCheck = { ok: true; patch: TablePatch } | { ok: false; field: Field };

// The contract's limits.
const NAME_MAX = 30;
const SEATS_MAX = 20;

export function tableDraftOf(table: Table): TableDraft {
  return {
    label: table.label ?? `Table ${table.code}`,
    area: table.area ?? '',
    seats: table.seats == null ? '' : String(table.seats),
  };
}

/** Checks the sheet and turns it into the change to save. Blank area or seats means "not set". */
export function checkTable(draft: TableDraft): TableCheck {
  const label = draft.label.trim();
  if (!label || label.length > NAME_MAX) return { ok: false, field: 'label' };
  const area = draft.area.trim();
  if (area.length > NAME_MAX) return { ok: false, field: 'area' };
  const seatsText = draft.seats.trim();
  let seats: number | null = null;
  if (seatsText) {
    seats = /^\d+$/.test(seatsText) ? Number(seatsText) : NaN;
    if (!(seats >= 1 && seats <= SEATS_MAX)) return { ok: false, field: 'seats' };
  }
  return { ok: true, patch: { label, area: area || null, seats } };
}

/** Each area once, in the order the tables first use it: the area tabs and the sheet's suggestions. */
export function areasOf(tables: readonly { area?: string | null }[]): string[] {
  const seen: string[] = [];
  for (const table of tables) {
    if (table.area && !seen.includes(table.area)) seen.push(table.area);
  }
  return seen;
}
