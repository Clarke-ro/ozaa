import { and, isNotNull, lt, or } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import {
  connectorEvents,
  connectorJobs,
  feedback,
  idempotencyKeys,
  orders,
  reservations,
} from '../db/schema.ts';

const DAY_MS = 24 * 60 * 60_000;

/**
 * Industry-standard retention windows (Ghana Data Protection Act 843, section 24):
 * - Guest contact details (name, phone, address, booking note) are anonymised 90 days after the
 *   order or visit while keeping anonymised financial figures intact for accounting and GRA tax
 *   records. This holds for every order, whatever its status: a real order is open for hours,
 *   so one still "preparing" after 90 days is stuck, and its contact details have no use left.
 * - Operational dedupe tables (`idempotency_keys`, `connector_events`, finished `connector_jobs`)
 *   are pruned once retries can no longer arrive, preventing unbounded table bloat.
 */
export const PII_RETENTION_DAYS = 90;
export const IDEMPOTENCY_RETENTION_DAYS = 7;
export const CONNECTOR_RETENTION_DAYS = 30;

export type RetentionSummary = {
  ordersAnonymised: number;
  reservationsAnonymised: number;
  feedbackAnonymised: number;
  idempotencyDeleted: number;
  connectorEventsDeleted: number;
  connectorJobsDeleted: number;
};

/**
 * Anonymises expired guest PII and prunes old operational rows. Safe to repeat on any schedule
 * and returns counts only (never personal data).
 */
export async function pruneRetention(db: Db, now: number): Promise<RetentionSummary> {
  const piiCutoff = new Date(now - PII_RETENTION_DAYS * DAY_MS);
  const idemCutoff = new Date(now - IDEMPOTENCY_RETENTION_DAYS * DAY_MS);
  const connCutoff = new Date(now - CONNECTOR_RETENTION_DAYS * DAY_MS);

  const [ordersRows, reservationRows, feedbackRows, idemRows, eventRows, jobRows] =
    await Promise.all([
      // Keep order amounts, items and payment methods for accounting; wipe only personal contact.
      db
        .update(orders)
        .set({ contact: null, deliveryAddress: null })
        .where(
          and(
            lt(orders.createdAt, piiCutoff),
            or(isNotNull(orders.contact), isNotNull(orders.deliveryAddress)),
          ),
        )
        .returning({ id: orders.id }),

      // Keep party size, timing, status and deposit figures; wipe guest name, phone and note.
      db
        .update(reservations)
        .set({ name: null, phone: null, note: null })
        .where(
          and(
            lt(reservations.startsAt, piiCutoff),
            or(
              isNotNull(reservations.name),
              isNotNull(reservations.phone),
              isNotNull(reservations.note),
            ),
          ),
        )
        .returning({ id: reservations.id }),

      // Keep sentiment and anonymised feedback; wipe optional contact name and phone.
      db
        .update(feedback)
        .set({ contactName: null, contactPhone: null })
        .where(
          and(
            lt(feedback.createdAt, piiCutoff),
            or(isNotNull(feedback.contactName), isNotNull(feedback.contactPhone)),
          ),
        )
        .returning({ id: feedback.id }),

      db
        .delete(idempotencyKeys)
        .where(lt(idempotencyKeys.createdAt, idemCutoff))
        .returning({ key: idempotencyKeys.key }),

      db
        .delete(connectorEvents)
        .where(lt(connectorEvents.receivedAt, connCutoff))
        .returning({ id: connectorEvents.id }),

      db
        .delete(connectorJobs)
        .where(
          and(
            lt(connectorJobs.createdAt, connCutoff),
            or(isNotNull(connectorJobs.doneAt), isNotNull(connectorJobs.failedAt)),
          ),
        )
        .returning({ id: connectorJobs.id }),
    ]);

  return {
    ordersAnonymised: ordersRows.length,
    reservationsAnonymised: reservationRows.length,
    feedbackAnonymised: feedbackRows.length,
    idempotencyDeleted: idemRows.length,
    connectorEventsDeleted: eventRows.length,
    connectorJobsDeleted: jobRows.length,
  };
}
