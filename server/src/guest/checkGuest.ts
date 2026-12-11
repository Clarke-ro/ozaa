import { and, eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { diningTables } from '../db/schema.ts';
import { tableKeyTag } from './tableKey.ts';
import { readGuestToken, type GuestClaims } from './token.ts';

/**
 * Reads a guest token and checks it still stands: signed, not expired, and, for a table visit,
 * started with the table's current key. Owners can give a table a new key (a new QR code), and
 * that ends every visit started with the old one. Null means the guest must start again.
 */
export async function checkGuest(
  db: Db,
  secret: string,
  token: string | undefined,
  now: number,
): Promise<GuestClaims | null> {
  const claims = readGuestToken(secret, token, now);
  if (!claims) return null;
  if (claims.tableCode === null) return claims;
  const [table] = await db
    .select({ secret: diningTables.secret })
    .from(diningTables)
    .where(and(eq(diningTables.venueId, claims.venueId), eq(diningTables.code, claims.tableCode)));
  // A table that was removed, or a token from before table keys, no longer counts.
  if (!table || !claims.keyTag || claims.keyTag !== tableKeyTag(table.secret)) return null;
  return claims;
}

/** The token from an `Authorization: Bearer …` header. */
export function bearerOf(header: string | undefined): string | undefined {
  return header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined;
}
