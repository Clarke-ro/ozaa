import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Every table has a secret key, printed inside its QR code (/slug/t/12?k=KEY). A table code is
 * short and easy to guess ("1" to "20"), so the code alone must not start a table visit: only
 * someone who scanned the real QR code has the key. 16 random bytes (128 bits) can't be guessed.
 */
export function newTableKey(): string {
  return randomBytes(16).toString('base64url');
}

/** True only when `given` is exactly the table's key. Compared in constant time. */
export function sameTableKey(given: string | undefined, key: string): boolean {
  if (!given) return false;
  // Hashing first makes both sides the same length, which timingSafeEqual needs.
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(key).digest();
  return timingSafeEqual(a, b);
}

/**
 * A short fingerprint of a key, kept in the guest token. When the owner gives the table a new
 * key, the fingerprint no longer matches, so every visit started with the old QR code ends.
 */
export function tableKeyTag(key: string): string {
  return createHash('sha256').update(`table-key:${key}`).digest('base64url').slice(0, 16);
}
