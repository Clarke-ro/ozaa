import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newTableKey, sameTableKey, tableKeyTag } from './tableKey.ts';

test('a table key is 128 random bits in URL-safe text, and never the same twice', () => {
  const key = newTableKey();
  assert.match(key, /^[A-Za-z0-9_-]{22}$/);
  assert.equal(Buffer.from(key, 'base64url').length, 16);
  assert.notEqual(newTableKey(), key);
});

test('keys compare exactly; a missing, shorter or changed key does not match', () => {
  const key = newTableKey();
  assert.equal(sameTableKey(key, key), true);
  assert.equal(sameTableKey(undefined, key), false);
  assert.equal(sameTableKey('', key), false);
  assert.equal(sameTableKey(key.slice(1), key), false);
  assert.equal(sameTableKey(`${key.slice(0, -1)}${key.endsWith('A') ? 'B' : 'A'}`, key), false);
});

test('the tag names a key without giving it away, and changes with the key', () => {
  const key = newTableKey();
  assert.equal(tableKeyTag(key), tableKeyTag(key));
  assert.notEqual(tableKeyTag(newTableKey()), tableKeyTag(key));
  assert.ok(!tableKeyTag(key).includes(key));
});
