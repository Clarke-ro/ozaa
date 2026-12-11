import { and, eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { diningTables, venues } from '../db/schema.ts';
import type { Paystack } from '../paystack.ts';
import { encryptionKey } from '../secrets/sealed.ts';
import { venuePaystack } from '../venues/venuePaystack.ts';

export const TEST_KEY = encryptionKey('a'.repeat(64));
export const VENUE_SECRET = 'sk_test_venuesecret1234';

/** Connects a venue to Paystack the way the owner app will: sealed secret, last 4 shown. */
export async function connectTestPaystack(
  db: Db,
  venueId: string,
  client: (secret: string) => Paystack = () => ({}) as Paystack,
) {
  const keys = venuePaystack({ db, key: TEST_KEY, client });
  await keys.save(
    venueId,
    { mode: 'test', publicKey: 'pk_test_abcdefghij', secretKey: VENUE_SECRET },
    Date.now(),
  );
  return keys;
}

/**
 * The secret key in a sample table's QR code (?k=…), read from the database the way a guest's
 * phone reads it from the address. Table visits need it (src/guest/tableKey.ts).
 */
export async function tableKeyOf(db: Db, venueSlug: string, tableCode: string): Promise<string> {
  const [row] = await db
    .select({ secret: diningTables.secret })
    .from(diningTables)
    .innerJoin(venues, eq(venues.id, diningTables.venueId))
    .where(and(eq(venues.slug, venueSlug), eq(diningTables.code, tableCode)));
  if (!row) throw new Error(`No table ${tableCode} at ${venueSlug}`);
  return row.secret;
}

/** The body for POST /guest-sessions that a scan of this table's QR code sends. */
export async function scanOf(db: Db, venueSlug: string, tableCode: string) {
  return { venueSlug, tableCode, tableKey: await tableKeyOf(db, venueSlug, tableCode) };
}
