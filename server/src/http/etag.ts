import { createHash } from 'node:crypto';
import type { Context } from 'hono';

/** Weak ETag for a JSON reply: stable for the same payload, cheap to compute. */
export function weakEtag(value: unknown): string {
  const hash = createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);
  return `W/"${hash}"`;
}

/** Strips the weak prefix so weak comparison (RFC 9110 section 8.8.3.2) matches both W/"x" and "x". */
function bareTag(tag: string): string {
  const trimmed = tag.trim();
  return trimmed.startsWith('W/') ? trimmed.slice(2).trim() : trimmed;
}

/** True when the caller's If-None-Match header already matches this ETag. */
export function matchesEtag(ifNoneMatch: string | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false;
  const target = bareTag(etag);
  return ifNoneMatch
    .split(',')
    .map((part) => part.trim())
    .some((part) => part === '*' || bareTag(part) === target);
}

/**
 * Replies with JSON plus an ETag header, or 304 Not Modified when the guest already has the exact
 * same version (BUILD.md section 10 & 11: saves mobile data on slow networks).
 */
export function jsonWithEtag(c: Context, body: unknown) {
  const etag = weakEtag(body);
  c.header('ETag', etag);
  if (matchesEtag(c.req.header('if-none-match'), etag)) {
    return c.body(null, 304);
  }
  return c.json(body);
}
