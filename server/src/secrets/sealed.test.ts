import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCipheriv, randomBytes } from 'node:crypto';
import { encryptionKey, openSecret, sealSecret, secretHint } from './sealed.ts';

const KEY = encryptionKey('a'.repeat(64));

/** A value sealed the old way (v1, the raw key, no purpose), as older rows in the database hold. */
function sealV1(key: Buffer, text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return ['v1', iv, cipher.getAuthTag(), body].map((part) => (typeof part === 'string' ? part : part.toString('base64url'))).join('.');
}

test('a sealed secret opens again with the same key, and never contains the secret', () => {
  const sealed = sealSecret(KEY, 'sk_test_abcdefghij1234', 'paystack-secret');
  assert.match(sealed, /^v2\./);
  assert.ok(!sealed.includes('sk_test'));
  assert.equal(openSecret(KEY, sealed, 'paystack-secret'), 'sk_test_abcdefghij1234');
  // A fresh random IV each time: the same key sealed twice looks different.
  assert.notEqual(sealSecret(KEY, 'sk_test_abcdefghij1234', 'paystack-secret'), sealed);
});

test('a changed letter or the wrong key is refused, not decrypted into nonsense', () => {
  const sealed = sealSecret(KEY, 'sk_test_abcdefghij1234', 'paystack-secret');
  const parts = sealed.split('.');
  parts[3] = Buffer.from('tampered!').toString('base64url');
  assert.throws(() => openSecret(KEY, parts.join('.'), 'paystack-secret'));
  assert.throws(() => openSecret(encryptionKey('b'.repeat(64)), sealed, 'paystack-secret'));
  assert.throws(() => openSecret(KEY, 'not-sealed', 'paystack-secret'));
});

test('the encryption key must be 32 bytes written as 64 hex characters', () => {
  assert.throws(() => encryptionKey('abc'));
  assert.throws(() => encryptionKey('z'.repeat(64)));
});

test('the hint shows only the last 4 characters', () => {
  assert.equal(secretHint('sk_test_abcdefghij1234'), '••••1234');
});

test('a shortened tag is refused: GCM must check all 16 bytes', () => {
  for (const sealed of [sealSecret(KEY, 'sk_test_abcdefghij1234', 'paystack-secret'), sealV1(KEY, 'sk_test_abcdefghij1234')]) {
    const parts = sealed.split('.');
    const tag = Buffer.from(parts[2]!, 'base64url');
    for (const length of [4, 8, 12, 15]) {
      parts[2] = tag.subarray(0, length).toString('base64url');
      assert.throws(() => openSecret(KEY, parts.join('.'), 'paystack-secret'), /sealed/i);
    }
  }
});

test('an IV of the wrong length is refused', () => {
  const parts = sealSecret(KEY, 'sk_test_abcdefghij1234', 'paystack-secret').split('.');
  parts[1] = randomBytes(8).toString('base64url');
  assert.throws(() => openSecret(KEY, parts.join('.'), 'paystack-secret'), /sealed/i);
});

test('older v1 values (raw key) still open, so stored secrets keep working', () => {
  const old = sealV1(KEY, 'sk_test_old_key_9999');
  assert.equal(openSecret(KEY, old, 'paystack-secret'), 'sk_test_old_key_9999');
  assert.equal(openSecret(KEY, old, 'chowdeck-secret'), 'sk_test_old_key_9999');
});

test('a v2 value opens only for the purpose it was sealed for', () => {
  const sealed = sealSecret(KEY, 'sk_test_abcdefghij1234', 'paystack-secret');
  assert.throws(() => openSecret(KEY, sealed, 'loyalty-token'));
  assert.throws(() => openSecret(KEY, sealed, 'chowdeck-secret'));
  // And a v2 value is not the raw-key v1 scheme with a new label.
  assert.throws(() => openSecret(KEY, sealed.replace(/^v2\./, 'v1.'), 'paystack-secret'));
});
