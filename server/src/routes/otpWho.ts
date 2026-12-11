import { and, eq, gt } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { orders } from '../db/schema.ts';
import { bearerOf, checkGuest } from '../guest/checkGuest.ts';
import { Problem } from '../http/problem.ts';

/**
 * The venue whose texts a loyalty code request spends. Only a visit that started at a table (with
 * the table's QR key) or that has paid for an order may ask: opening the venue link alone is
 * free, so it must not cost the venue money.
 */
export async function venueAllowedToText(
  db: Db,
  guestSecret: string,
  authorization: string | undefined,
  now: number,
): Promise<string> {
  const guest = await checkGuest(db, guestSecret, bearerOf(authorization), now);
  if (!guest)
    throw new Problem(401, 'unauthorized', 'Start again from the venue’s QR code or link.');
  if (guest.tableCode !== null) return guest.venueId;
  const [paid] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.guestSessionId, guest.sid),
        eq(orders.venueId, guest.venueId),
        gt(orders.paidPesewas, 0),
      ),
    )
    .limit(1);
  if (!paid)
    throw new Problem(
      403,
      'otp_needs_table',
      'Scan the code on your table to join, or join after you pay for an order.',
    );
  return guest.venueId;
}
