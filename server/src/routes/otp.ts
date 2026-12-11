import { createHmac, hkdfSync, randomInt, timingSafeEqual } from 'node:crypto';
import { Hono } from 'hono';
import { and, desc, eq, gte, isNull, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.ts';
import { otpCodes } from '../db/schema.ts';
import { LOYALTY_TTL_MS, signLoyaltyToken } from '../guest/loyaltyToken.ts';
import { body, Problem } from '../http/problem.ts';
import { clientIp, slidingWindow } from '../http/rateLimit.ts';
import type { Log } from '../log.ts';
import type { SmsSender } from '../sms/arkesel.ts';
import {
  DAY_MS,
  explainSendBlock,
  GLOBAL_BUCKET,
  MAX_TRIES,
  phoneLimitRow,
  reserveBucket,
  reservePhone,
  RESEND_MS,
  sendBucket,
  undoBucket,
  undoPhone,
} from './otpQuota.ts';
import { venueAllowedToText } from './otpWho.ts';

const CODE_TTL_MS = 5 * 60_000;
// Every text costs money. A dining room's guests share one Wi-Fi address, but few of them join
// loyalty in the same hour: 20 texts an hour from one address is plenty for them, and little to a
// script. The per-phone, per-venue and all-venue caps sit behind this.
const PER_IP_PER_HOUR = 20;
// Texts all venues together may send per rolling day, when SMS_GLOBAL_DAILY_LIMIT isn't set. The
// last stop on cost if many venues are drained at once.
export const GLOBAL_DAILY_LIMIT = 1_000;
// A person tries a code a few times. These stop a burst of guesses, not a busy dining room.
const VERIFY_PER_PHONE_PER_MINUTE = 30;
const VERIFY_PER_IP_PER_MINUTE = 60;
// Wrong codes one address may send in an hour before it is stopped from checking codes. Each code
// already dies after 5 wrong tries (MAX_TRIES), so this stops one address guessing across many
// phones. It is counted per address, never per phone: a stranger guessing wrong must not lock
// the phone's owner out. 30 leaves room for a dining room of guests who mistype.
const WRONG_PER_IP_PER_HOUR = 30;

export type OtpDeps = {
  db: Db;
  now: () => number;
  /**
   * The root of the key that hashes phones and codes, so the tables hold neither. In production
   * this is the guest token secret, so a key for hashing only is made from it (otpHashKey).
   */
  hashSecret: string;
  /** Reads the guest session a text request must carry. The secret that signs guest tokens. */
  guestSecret: string;
  /** Seals loyalty tokens (the server's encryption key). */
  loyaltyKey: Buffer;
  sms: SmsSender | null;
  /** Texts one venue may send per rolling day. */
  dailyLimit: number;
  /** Texts all venues together may send per rolling day. Defaults to GLOBAL_DAILY_LIMIT. */
  globalDailyLimit?: number;
  /** Tests pass a small address cap. Production uses PER_IP_PER_HOUR. */
  ipPerHour?: number;
  log: Log;
};

const request = z.object({
  phone: z.string().regex(/^\+233\d{9}$/),
  purpose: z.literal('guest_loyalty'),
});
const verifyBody = request.extend({ code: z.string().regex(/^\d{6}$/) });

/**
 * The key that hashes phones and codes: made from the secret with HKDF, so it is never the same
 * key that signs guest tokens. Changing it only matters for an hour: codes last 5 minutes and the
 * per-phone limits an hour; loyalty members keep the phone itself, never this hash.
 */
export function otpHashKey(secret: string): Buffer {
  return Buffer.from(hkdfSync('sha256', secret, Buffer.alloc(0), 'cravins/otp-hash', 32));
}

function sameHash(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  // Hashes are fixed length. A mismatch would throw, and a thrown compare is not a wrong code.
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Guest phone codes for loyalty (api/openapi.yaml auth/otp). Staff sign in with Clerk. */
export function otpRoutes(deps: OtpDeps) {
  const app = new Hono();
  const { db } = deps;
  const hashKey = otpHashKey(deps.hashSecret);
  const hash = (text: string) => createHmac('sha256', hashKey).update(text).digest('hex');
  // Per-IP counts live in memory: one dyno serves every request. A restart clears them.
  const sendsByIp = slidingWindow({
    limit: deps.ipPerHour ?? PER_IP_PER_HOUR,
    windowMs: 60 * 60_000,
    now: deps.now,
  });
  const verifyByIp = slidingWindow({
    limit: VERIFY_PER_IP_PER_MINUTE,
    windowMs: 60_000,
    now: deps.now,
  });
  const verifyByPhone = slidingWindow({
    limit: VERIFY_PER_PHONE_PER_MINUTE,
    windowMs: 60_000,
    now: deps.now,
  });
  const wrongByIp = slidingWindow({
    limit: WRONG_PER_IP_PER_HOUR,
    windowMs: 60 * 60_000,
    now: deps.now,
  });

  const limited = (code: 'rate_limited' | 'resend_too_soon', seconds: number) =>
    new Problem(429, code, `Too many tries. Wait ${seconds} seconds and try again.`);
  const wrong = new Problem(
    401,
    'bad_code',
    'That code didn’t work. Check it, or ask for a new one.',
  );

  app.post('/auth/otp/request', async (c) => {
    const input = await body(c, request);
    const now = deps.now();
    if (!deps.sms)
      throw new Problem(503, 'sms_not_ready', 'Texts are not set up on this server yet.');
    const venueId = await venueAllowedToText(
      db,
      deps.guestSecret,
      c.req.header('authorization'),
      now,
    );
    const bucket = sendBucket(venueId);
    const ip = clientIp(c.req.header('x-forwarded-for'));
    if (!sendsByIp.hit(ip)) throw limited('rate_limited', 3600);

    const phoneHash = hash(input.phone);
    let phoneStamp: Date | null = null;
    let bucketStamp: Date | null = null;
    let globalStamp: Date | null = null;
    let codeId: string | null = null;
    try {
      phoneStamp = await reservePhone(db, phoneHash, now);
      if (!phoneStamp) {
        const row = await phoneLimitRow(db, phoneHash);
        throw row ? explainSendBlock(row, now) : limited('rate_limited', 3600);
      }
      bucketStamp = await reserveBucket(db, bucket, now, deps.dailyLimit);
      if (!bucketStamp) {
        deps.log({ event: 'otp_daily_limit', bucket });
        throw new Problem(503, 'sms_busy', 'Texts are paused for now. Try again later.');
      }
      globalStamp = await reserveBucket(
        db,
        GLOBAL_BUCKET,
        now,
        deps.globalDailyLimit ?? GLOBAL_DAILY_LIMIT,
      );
      if (!globalStamp) {
        deps.log({ event: 'otp_global_daily_limit' });
        throw new Problem(503, 'sms_busy', 'Texts are paused for now. Try again later.');
      }

      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      codeId = `otp_${crypto.randomUUID().replaceAll('-', '')}`;
      await db.insert(otpCodes).values({
        id: codeId,
        phoneHash,
        codeHash: hash(`${phoneHash}:${code}`),
        sentAt: new Date(now),
        expiresAt: new Date(now + CODE_TTL_MS),
      });
      try {
        await deps.sms(
          input.phone,
          `${code} is your Cravins code. It expires in 5 minutes. Don't share it.`,
        );
      } catch {
        // The SMS provider failed or timed out. The guest can try again; it's not a server bug.
        throw new Problem(
          503,
          'sms_unavailable',
          'The text could not be sent. Try again in a moment.',
        );
      }
    } catch (error) {
      sendsByIp.drop(ip);
      // The text did not go out, so the code and the reserved slots must not stand.
      try {
        if (codeId) await db.delete(otpCodes).where(eq(otpCodes.id, codeId));
        if (globalStamp) await undoBucket(db, GLOBAL_BUCKET, globalStamp);
        if (bucketStamp) await undoBucket(db, bucket, bucketStamp);
        if (phoneStamp) await undoPhone(db, phoneHash, phoneStamp);
      } catch {
        // The guest still hears the original problem.
      }
      throw error;
    }
    // Expired codes are useless; a day later they no longer matter to anyone reading the table.
    // A failed tidy-up must not turn a text that was sent into an error.
    await db
      .delete(otpCodes)
      .where(lt(otpCodes.expiresAt, new Date(now - DAY_MS)))
      .catch(() => undefined);
    return c.json({ expiresInSeconds: CODE_TTL_MS / 1000, resendInSeconds: RESEND_MS / 1000 }, 202);
  });

  app.post('/auth/otp/verify', async (c) => {
    const input = await body(c, verifyBody);
    const now = deps.now();
    const ip = clientIp(c.req.header('x-forwarded-for'));
    if (wrongByIp.full(ip)) throw limited('rate_limited', 3600);
    if (!verifyByIp.hit(ip)) throw limited('rate_limited', 60);
    const phoneHash = hash(input.phone);
    if (!verifyByPhone.hit(phoneHash)) throw limited('rate_limited', 60);

    const [row] = await db
      .select()
      .from(otpCodes)
      .where(
        and(
          eq(otpCodes.phoneHash, phoneHash),
          isNull(otpCodes.usedAt),
          gte(otpCodes.expiresAt, new Date(now)),
        ),
      )
      .orderBy(desc(otpCodes.sentAt))
      .limit(1);
    if (!row) throw wrong;
    if (row.attempts >= MAX_TRIES) throw limited('rate_limited', 300);

    // One statement, rechecked under the row lock: parallel guesses cannot all pass.
    const [taken] = await db
      .update(otpCodes)
      .set({ attempts: sql`${otpCodes.attempts} + 1` })
      .where(
        and(eq(otpCodes.id, row.id), isNull(otpCodes.usedAt), lt(otpCodes.attempts, MAX_TRIES)),
      )
      .returning({ id: otpCodes.id, codeHash: otpCodes.codeHash });
    if (!taken) throw limited('rate_limited', 300);

    if (!sameHash(hash(`${phoneHash}:${input.code}`), taken.codeHash)) {
      // The code itself has used one of its 5 tries above. The address that guessed is counted
      // too; the phone is not, so nobody can lock someone else out by guessing wrong.
      wrongByIp.hit(ip);
      throw wrong;
    }

    // One use only, and only one of a parallel pair can take it.
    const [used] = await db
      .update(otpCodes)
      .set({ usedAt: new Date(now) })
      .where(and(eq(otpCodes.id, taken.id), isNull(otpCodes.usedAt)))
      .returning({ id: otpCodes.id });
    if (!used) throw wrong;

    const exp = now + LOYALTY_TTL_MS;
    return c.json({
      accessToken: signLoyaltyToken(deps.loyaltyKey, input.phone, exp),
      expiresAt: new Date(exp).toISOString(),
    });
  });

  return app;
}
