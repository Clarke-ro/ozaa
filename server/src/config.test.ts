import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readConfig } from './config.ts';

const base = {
  ENCRYPTION_KEY: 'a'.repeat(64),
  DATABASE_URL: 'postgres://localhost/cravins',
  GUEST_TOKEN_SECRET: 's'.repeat(32),
};

// Supabase's session pooler allows 15 clients. During a deploy the old and new server overlap,
// and the release step migrates with one more: 6 + 6 + 1 fits (2026-12-01 outage, 10 + 10 didn't).
test('the database pool defaults to 6, so two servers and a migration fit in 15', () => {
  assert.equal(readConfig(base).DATABASE_POOL_MAX, 6);
  assert.ok(2 * readConfig(base).DATABASE_POOL_MAX + 1 <= 15);
  assert.equal(readConfig({ ...base, DATABASE_POOL_MAX: '12' }).DATABASE_POOL_MAX, 12);
  assert.throws(() => readConfig({ ...base, DATABASE_POOL_MAX: '0' }));
  assert.throws(() => readConfig({ ...base, DATABASE_POOL_MAX: '50' }));
});

test('outside channels stay off unless CONNECTORS_ENABLED is exactly "true"', () => {
  assert.equal(readConfig(base).CONNECTORS_ENABLED, false);
  assert.equal(readConfig({ ...base, CONNECTORS_ENABLED: 'true' }).CONNECTORS_ENABLED, true);
  assert.equal(readConfig({ ...base, CONNECTORS_ENABLED: 'false' }).CONNECTORS_ENABLED, false);
  assert.equal(readConfig({ ...base, CONNECTORS_ENABLED: 'yes' }).CONNECTORS_ENABLED, false);
});

test('texts across all venues stop at 1,000 a day unless SMS_GLOBAL_DAILY_LIMIT says otherwise', () => {
  assert.equal(readConfig(base).SMS_GLOBAL_DAILY_LIMIT, 1_000);
  assert.equal(
    readConfig({ ...base, SMS_GLOBAL_DAILY_LIMIT: '5000' }).SMS_GLOBAL_DAILY_LIMIT,
    5_000,
  );
  assert.throws(() => readConfig({ ...base, SMS_GLOBAL_DAILY_LIMIT: '0' }));
});
