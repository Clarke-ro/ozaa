import type { Table } from '@/lib/api/types';
import { DEMO_TABLE_KEY } from './demo';

/**
 * Mock only: a new table's key. The real server makes 128 random bits with node:crypto; the mock
 * only needs keys that differ, so a new QR code can be seen to replace the old one.
 */
export function mockTableKey(): string {
  return `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`.slice(
    0,
    22,
  );
}

/** The key a table's QR code holds, read back from its address, or the sample key. */
export function keyOfTable(table: Pick<Table, 'qrUrl'>): string {
  const match = /[?&]k=([^&]+)/.exec(table.qrUrl ?? '');
  return match?.[1] ? decodeURIComponent(match[1]) : DEMO_TABLE_KEY;
}
