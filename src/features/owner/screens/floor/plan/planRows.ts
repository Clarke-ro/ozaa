import { seatsToDraw, tableShape } from './chairLayout';

/**
 * The tables in rows, in table order, like the picture's grid: a wide table takes two spots and
 * a small one takes one. A wide table that would not fit at the end of a row starts the next.
 */
export function planRows<T extends { seats?: number | null }>(
  tables: readonly T[],
  columns: number,
): T[][] {
  const rows: T[][] = [];
  let row: T[] = [];
  let used = 0;
  for (const table of tables) {
    const spots = Math.min(columns, tableShape(seatsToDraw(table.seats)) === 'wide' ? 2 : 1);
    if (used + spots > columns) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push(table);
    used += spots;
  }
  if (row.length > 0) rows.push(row);
  return rows;
}
