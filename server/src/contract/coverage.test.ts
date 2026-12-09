import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { operationIds } from './contract.ts';

// BUILD.md 5.2: every operation in the contract has a test that checks a real answer against it.
// Each test file runs in its own process, so this reads the tests themselves: an operation is
// covered when some test calls expectContract('<operationId>', …).
const SRC = fileURLToPath(new URL('..', import.meta.url));

function testFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return testFiles(path);
    return entry.name.endsWith('.test.ts') ? [path] : [];
  });
}

// Frontend first (AGENTS.md rule 1): a product's contract and mock come before its server, which
// waits for Clarke's yes on the screens. Its operations wait here until then, by name.
const SERVER_LATER: Record<string, string> = {
  ownerWatchVenue: 'BUILD.md 9.7b: the live-updates stream on the server.',
  ownerUpdateTable: 'BUILD.md 9b.5: tables and reservations on the server.',
  ownerListReservations: 'BUILD.md 9b.6: tables and reservations on the server.',
  ownerCreateReservation: 'BUILD.md 9b.6: tables and reservations on the server.',
  ownerUpdateReservation: 'BUILD.md 9b.6: tables and reservations on the server.',
  ownerCancelReservation: 'BUILD.md 9b.6: tables and reservations on the server.',
  ownerMarkNoShow: 'BUILD.md 9b.6: tables and reservations on the server.',
  ownerSeatReservation: 'BUILD.md 9b.6: tables and reservations on the server.',
  ownerRecordDeposit: 'BUILD.md 9b.6: tables and reservations on the server.',
  ownerRefundDeposit: 'BUILD.md 9b.6: tables and reservations on the server.',
};

function checkedOperations(): Set<string> {
  const checked = new Set<string>();
  for (const file of testFiles(SRC)) {
    for (const match of readFileSync(file, 'utf8').matchAll(/expectContract\(\s*'(\w+)'/g)) {
      checked.add(match[1]!);
    }
  }
  return checked;
}

test('every operation in the contract has a contract check in some test', () => {
  const checked = checkedOperations();
  const missing = operationIds().filter((id) => !checked.has(id) && !(id in SERVER_LATER));
  assert.deepEqual(missing, [], 'add an expectContract check for each, in the test that calls it');
});

test('the server-later list only holds operations that are in the contract and not yet built', () => {
  const checked = checkedOperations();
  const ids = new Set(operationIds());
  for (const id of Object.keys(SERVER_LATER)) {
    assert.ok(ids.has(id), `${id} is not in the contract`);
    assert.ok(!checked.has(id), `${id} has a server check now: take it off SERVER_LATER`);
  }
});
