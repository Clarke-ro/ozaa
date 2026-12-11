import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

/**
 * Venue secrets (each restaurant's Paystack and Chowdeck keys) and guest loyalty tokens are
 * sealed with AES-256-GCM. GCM both hides the text and detects any change to it: a tampered or
 * wrongly keyed value throws instead of opening into a wrong key. The encryption key lives only
 * in the server's settings (ENCRYPTION_KEY), never in the database, so a copy of the database
 * alone reveals no keys.
 *
 * Stored form: <version>.<iv>.<tag>.<ciphertext>, each part base64url.
 * - v2 (all new values): sealed with a subkey made from ENCRYPTION_KEY for one purpose, so a
 *   value sealed for one use (say a loyalty token) can never be opened as another (a venue key).
 * - v1 (older rows): sealed with ENCRYPTION_KEY itself. Still opened, so stored keys keep working.
 */
export type SecretPurpose = 'paystack-secret' | 'chowdeck-secret' | 'loyalty-token';

// GCM's IV is 12 bytes and its tag 16. Node would accept a tag as short as 4 bytes, which makes
// forging far easier, so both lengths are checked before anything is opened.
const IV_BYTES = 12;
const TAG_BYTES = 16;

export function encryptionKey(hex: string): Buffer {
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new Error('ENCRYPTION_KEY must be 64 hex characters (32 bytes).');
  return Buffer.from(hex, 'hex');
}

/** A separate 32-byte key for one purpose, made from the main key with HKDF-SHA256. */
function purposeKey(key: Buffer, purpose: SecretPurpose): Buffer {
  return Buffer.from(hkdfSync('sha256', key, Buffer.alloc(0), `cravins/sealed/v2/${purpose}`, 32));
}

export function sealSecret(key: Buffer, text: string, purpose: SecretPurpose): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', purposeKey(key, purpose), iv, { authTagLength: TAG_BYTES });
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return ['v2', iv, cipher.getAuthTag(), body].map((part) => (typeof part === 'string' ? part : part.toString('base64url'))).join('.');
}

export function openSecret(key: Buffer, sealed: string, purpose: SecretPurpose): string {
  const [version, ivText, tagText, bodyText, extra] = sealed.split('.');
  if ((version !== 'v1' && version !== 'v2') || !ivText || !tagText || !bodyText || extra !== undefined) {
    throw new Error('Not a sealed secret.');
  }
  const iv = Buffer.from(ivText, 'base64url');
  const tag = Buffer.from(tagText, 'base64url');
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) throw new Error('Not a sealed secret.');
  const openKey = version === 'v2' ? purposeKey(key, purpose) : key;
  const decipher = createDecipheriv('aes-256-gcm', openKey, iv, { authTagLength: TAG_BYTES });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(Buffer.from(bodyText, 'base64url')), decipher.final()]).toString('utf8');
}

/** What the owner app may show of a secret: its last 4 characters. */
export function secretHint(secret: string): string {
  return `••••${secret.slice(-4)}`;
}
