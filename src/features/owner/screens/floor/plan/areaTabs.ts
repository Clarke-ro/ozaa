import { areasOf } from '../../../desk/tableForm';

/** The tab for tables the owner has not put in an area yet. */
export const NO_AREA = '__none';

/**
 * The area tabs over the plan ("Main Dining", "Terrace", "Outdoor"), in the order the tables use
 * them, then one for tables with no area. A venue with no areas gets no tabs at all.
 */
export function areaTabsOf(tables: readonly { area?: string | null }[]): string[] {
  const areas = areasOf(tables);
  if (areas.length === 0) return [];
  return tables.some((table) => !table.area) ? [...areas, NO_AREA] : areas;
}

/** Whether a table is in the picked tab. No tab picked shows every table. */
export function inArea(table: { area?: string | null }, tab: string | null): boolean {
  if (tab === null) return true;
  return tab === NO_AREA ? !table.area : table.area === tab;
}

/**
 * Tables in the order a waiter counts them: "2" before "12" (numbers compared as numbers), named
 * tables after, by name. Returns a new list.
 */
export function roomOrder<T extends { code: string }>(tables: readonly T[]): T[] {
  return [...tables].sort((a, b) =>
    a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' }),
  );
}
