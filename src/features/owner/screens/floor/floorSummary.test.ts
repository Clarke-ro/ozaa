import type { FloorTable } from '@/lib/api/types';
import { floorSummary } from './floorSummary';

const table = (id: string, status: FloorTable['status']): FloorTable => ({
  id,
  code: id,
  seats: 4,
  status,
});

describe('floorSummary', () => {
  test('counts occupied tables and tables needing attention cleanly', () => {
    const now = new Date('2026-12-10T18:00:00Z');
    const items: FloorTable[] = [
      table('1', 'waiting_to_pay'),
      table('2', 'waiting_to_pay'),
      table('3', 'ordered'),
      table('4', 'free'),
      table('5', 'free'),
    ];
    expect(floorSummary(items, 30, now)).toEqual({
      occupied: 3,
      total: 5,
      needsAttention: 2,
    });
  });

  test('returns zeros for an empty floor', () => {
    expect(floorSummary([], 30, new Date('2026-12-10T18:00:00Z'))).toEqual({
      occupied: 0,
      total: 0,
      needsAttention: 0,
    });
  });
});
