import type { FloorTable } from '@/lib/api/types';
import { needsYou, roomLook } from './plan/roomLook';

export type FloorSummary = {
  occupied: number;
  total: number;
  needsAttention: number;
};

/** Live occupancy and urgent-table counts for the Floor screen header pills. */
export function floorSummary(
  tables: readonly FloorTable[],
  holdMinutes: number,
  now: Date,
): FloorSummary {
  let occupied = 0;
  let needsAttention = 0;
  for (const table of tables) {
    if (roomLook(table, holdMinutes, now) === 'onDine') occupied += 1;
    if (needsYou(table.status) !== null) needsAttention += 1;
  }
  return { occupied, total: tables.length, needsAttention };
}
