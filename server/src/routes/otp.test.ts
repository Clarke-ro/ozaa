import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createApp } from '../app.ts';
import { expectContract } from '../contract/contract.ts';
import { eq } from 'drizzle-orm';
import {
  businesses,
  diningTables,
  orders,
  otpCodes,
  otpPhoneLimits,
  venues,
} from '../db/schema.ts';
import { testDb } from '../db/testDb.ts';
import { readLoyaltyToken } from '../guest/loyaltyToken.ts';
import { tableKeyTag } from '../guest/tableKey.ts';
import { signGuestToken } from '../guest/token.ts';
import type { PaymentService } from '../payments.ts';
import type { SmsSender } from '../sms/arkesel.ts';
import { TEST_KEY } from './testHelpers.ts';

const PHONE = '+233241234567';
const SECRET = 'x'.repeat(32);

const EXP = Date.parse('2027-01-01T00:00:00Z');

async function setup(
  dailyLimit = 300,
  sms?: SmsSender,
  options: { ipPerHour?: number; globalDailyLimit?: number } = { ipPerHour: 10 },
) {
  const db = await testDb();
  // Two venues, each with table 1 (key "key-<venue>").
  for (const id of ['ven_a', 'ven_b']) {
    await db.insert(businesses).values({ id: `bus_${id}`, name: id });
    await db
      .insert(venues)
      .values({ id, businessId: `bus_${id}`, slug: id.replace('_', '-'), name: id, profile: {} });
    await db
      .insert(diningTables)
      .values({ id: `tbl_${id}`, venueId: id, code: '1', secret: `key-${id}` });
  }
  let clock = Date.parse('2026-11-17T12:00:00Z');
  const texts: { to: string; text: string }[] = [];
  const logs: Record<string, unknown>[] = [];
  const send = sms ?? (async (to: string, text: string) => void texts.push({ to, text }));
  const app = createApp({
    payments: {} as PaymentService,
    otp: {
      db,
      now: () => clock,
      hashSecret: SECRET,
      guestSecret: SECRET,
      loyaltyKey: TEST_KEY,
      sms: send,
      dailyLimit,
      ...options,
    },
    allowedOrigins: [],
    log: (event) => logs.push(event),
    ping: async () => undefined,
  });
  const call = async (path: string, body: unknown, ip = '1.2.3.4', authorization?: string) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-forwarded-for': `9.9.9.9, ${ip}`,
    };
    if (authorization) headers.Authorization = authorization;
    const res = await app.request(`/v1${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    return {
      status: res.status,
      json: (await res.json().catch(() => null)) as { code?: string; accessToken?: string },
    };
  };
  // A guest at table 1, as a scan of its QR code makes one.
  const guest = (venueId = 'ven_a') =>
    `Bearer ${signGuestToken(SECRET, { venueId, tableCode: '1', keyTag: tableKeyTag(`key-${venueId}`), exp: EXP })}`;
  // A guest who opened the venue link (pickup or delivery), with no table.
  const linkGuest = (sid: string, venueId = 'ven_a') =>
    `Bearer ${signGuestToken(SECRET, { sid, venueId, tableCode: null, exp: EXP })}`;
  const ask = (phone = PHONE, ip?: string, authorization = guest()) =>
    call('/auth/otp/request', { phone, purpose: 'guest_loyalty' }, ip, authorization);
  const codeIn = (i = -1) => texts.at(i)!.text.slice(0, 6);
  return {
    db,
    call,
    ask,
    texts,
    logs,
    codeIn,
    guest,
    linkGuest,
    tick: (ms: number) => (clock += ms),
    now: () => clock,
  };
}

const wrongCode = (real: string) => (real === '000000' ? '111111' : '000000');

test('a code by SMS, once, proves the phone; the token holds the number sealed', async () => {
  const { call, ask, texts, codeIn, now } = await setup();
  const sent = await ask();
  expectContract('requestOtp', 202, sent.json);
  assert.equal(texts[0]!.to, PHONE);
  const wrong = await call('/auth/otp/verify', {
    phone: PHONE,
    code: codeIn() === '000000' ? '111111' : '000000',
    purpose: 'guest_loyalty',
  });
  expectContract('verifyOtp', 401, wrong.json);
  const ok = await call('/auth/otp/verify', {
    phone: PHONE,
    code: codeIn(),
    purpose: 'guest_loyalty',
  });
  expectContract('verifyOtp', 200, ok.json);
  const accessToken = ok.json.accessToken ?? '';
  assert.ok(accessToken && !accessToken.includes('241234567'));
  assert.equal(readLoyaltyToken(TEST_KEY, accessToken, now()), PHONE);
  // The same code can't be used twice.
  assert.equal(
    (await call('/auth/otp/verify', { phone: PHONE, code: codeIn(), purpose: 'guest_loyalty' }))
      .status,
    401,
  );
});

test('limits: 30 seconds between texts, 5 a phone an hour, the address cap, 5 guesses a code', async () => {
  const { call, ask, tick } = await setup();
  await ask();
  assert.equal((await ask()).json.code, 'resend_too_soon');
  for (let i = 0; i < 4; i += 1) {
    tick(31_000);
    assert.equal((await ask()).status, 202);
  }
  tick(31_000);
  assert.equal((await ask()).status, 429);
  for (let i = 0; i < 5; i += 1) assert.equal((await ask(`+23320000000${i}`)).status, 202);
  assert.equal((await ask('+233200000009')).status, 429, 'the same IP hit its hourly cap');
  assert.equal((await ask('+233200000009', '5.6.7.8')).status, 202);

  tick(31_000);
  await ask('+233270000000', '8.8.8.8');
  for (let i = 0; i < 5; i += 1)
    await call('/auth/otp/verify', {
      phone: '+233270000000',
      code: '999999',
      purpose: 'guest_loyalty',
    });
  assert.equal(
    (
      await call('/auth/otp/verify', {
        phone: '+233270000000',
        code: '999999',
        purpose: 'guest_loyalty',
      })
    ).status,
    429,
  );
});

test('parallel wrong guesses cannot get past the five tries on one code', async () => {
  const { call, ask, codeIn, db } = await setup();
  await ask();
  const code = wrongCode(codeIn());
  const guesses = await Promise.all(
    Array.from({ length: 20 }, () =>
      call('/auth/otp/verify', { phone: PHONE, code, purpose: 'guest_loyalty' }),
    ),
  );
  const wrong = guesses.filter((result) => result.status === 401);
  const blocked = guesses.filter((result) => result.status === 429);
  assert.equal(wrong.length, 5);
  assert.equal(blocked.length, 15);
  const [row] = await db.select().from(otpCodes);
  assert.equal(row?.attempts, 5);
});

test('one code can be redeemed only once, even from parallel requests', async () => {
  const { call, ask, codeIn } = await setup();
  await ask();
  const code = codeIn();
  const guesses = await Promise.all(
    Array.from({ length: 8 }, () =>
      call('/auth/otp/verify', { phone: PHONE, code, purpose: 'guest_loyalty' }),
    ),
  );
  assert.equal(guesses.filter((result) => result.status === 200).length, 1);
  assert.ok(
    guesses.every(
      (result) => result.status === 200 || result.status === 401 || result.status === 429,
    ),
  );
});

test('parallel texts to one phone still wait 30 seconds, and one address cannot slip past 10 an hour', async () => {
  const { ask, texts } = await setup();
  const samePhone = await Promise.all(Array.from({ length: 8 }, () => ask(PHONE, '7.7.7.7')));
  assert.equal(samePhone.filter((result) => result.status === 202).length, 1);
  assert.equal(texts.length, 1);

  const burst = await Promise.all(
    Array.from({ length: 15 }, (_, i) =>
      ask(`+2332500000${String(i).padStart(2, '0')}`, '8.8.4.4'),
    ),
  );
  assert.equal(burst.filter((result) => result.status === 202).length, 10);
  assert.equal(texts.length, 11);
});

test('a full venue bucket does not pause texts for another venue', async () => {
  const { ask, texts, guest } = await setup(2);
  await ask('+233200000001', '1.1.1.1', guest('ven_a'));
  await ask('+233200000002', '1.1.1.2', guest('ven_a'));
  assert.equal((await ask('+233200000003', '1.1.1.3', guest('ven_a'))).json.code, 'sms_busy');
  assert.equal((await ask('+233200000004', '1.1.1.4', guest('ven_b'))).status, 202);
  assert.equal(texts.length, 3);
});

test('only a table visit, or a visit that paid for an order, may ask for a text', async () => {
  const { ask, db, texts, linkGuest, guest } = await setup();
  const none = await ask('+233200000001', '1.1.1.1', '');
  assert.equal(none.status, 401);
  expectContract('requestOtp', 401, none.json);
  assert.equal((await ask('+233200000001', '1.1.1.1', 'Bearer not-a-guest-token')).status, 401);

  // Opening the venue link costs nothing, so it alone can't spend texts.
  const link = linkGuest('sid_link');
  const refused = await ask('+233200000002', '1.1.1.2', link);
  assert.equal(refused.status, 403);
  expectContract('requestOtp', 403, refused.json);
  assert.equal(refused.json.code, 'otp_needs_table');
  // An unpaid order is not enough; once it is paid, the same visit may ask.
  const order = {
    venueId: 'ven_a',
    number: 1,
    businessDay: '2026-11-17',
    status: 'received' as const,
    subtotalPesewas: 5_000,
    totalPesewas: 5_000,
  };
  await db.insert(orders).values({ ...order, id: 'ord_link', guestSessionId: 'sid_link' });
  assert.equal((await ask('+233200000002', '1.1.1.2', link)).status, 403);
  await db.update(orders).set({ paidPesewas: 5_000 }).where(eq(orders.id, 'ord_link'));
  assert.equal((await ask('+233200000002', '1.1.1.2', link)).status, 202);
  // A paid order at another venue does not count here.
  assert.equal((await ask('+233200000003', '1.1.1.3', linkGuest('sid_link', 'ven_b'))).status, 403);

  // A table visit whose QR code was replaced has ended.
  await db.update(diningTables).set({ secret: 'new-key' }).where(eq(diningTables.id, 'tbl_ven_a'));
  assert.equal((await ask('+233200000004', '1.1.1.4', guest('ven_a'))).status, 401);
  assert.equal(texts.length, 1);
});

test('wrong guesses burn that code and slow the guessing address, but never lock the phone', async () => {
  const { call, ask, tick, codeIn } = await setup();
  const phone = '+233271111111';
  const verify = (ip: string, code = wrongCode(codeIn())) =>
    call('/auth/otp/verify', { phone, code, purpose: 'guest_loyalty' }, ip);
  // Someone else asks for codes to this phone and guesses wrong, many times.
  for (let round = 0; round < 3; round += 1) {
    if (round > 0) tick(31_000);
    assert.equal((await ask(phone, '6.6.6.6')).status, 202);
    for (let i = 0; i < 5; i += 1) assert.equal((await verify('6.6.6.6')).status, 401);
    // Five wrong tries use up the code: even the right code no longer works.
    assert.equal((await verify('6.6.6.6', codeIn())).status, 429);
  }
  // The phone's owner, from their own address, still gets a code and gets in.
  tick(31_000);
  assert.equal((await ask(phone, '1.2.1.2')).status, 202);
  assert.equal((await verify('1.2.1.2', codeIn())).status, 200);
});

test('an address that keeps guessing wrong is stopped from checking codes for an hour', async () => {
  const { call, ask, tick, codeIn } = await setup(300, undefined, { ipPerHour: 100 });
  const phones = Array.from({ length: 7 }, (_, i) => `+23326000000${i}`);
  let wrong = 0;
  for (const phone of phones) {
    await ask(phone, '6.6.6.6');
    for (let i = 0; i < 5; i += 1) {
      const res = await call(
        '/auth/otp/verify',
        { phone, code: wrongCode(codeIn()), purpose: 'guest_loyalty' },
        '6.6.6.6',
      );
      if (res.status === 401) wrong += 1;
    }
  }
  assert.equal(wrong, 30);
  tick(31_000);
  await ask(phones[0], '1.2.1.2');
  const right = { phone: phones[0], code: codeIn(), purpose: 'guest_loyalty' };
  assert.equal((await call('/auth/otp/verify', right, '6.6.6.6')).status, 429);
  // The same code still works from the phone owner's own address.
  assert.equal((await call('/auth/otp/verify', right, '1.2.1.2')).status, 200);
  tick(60 * 60_000);
  await ask(phones[1], '1.2.1.2');
  const later = { phone: phones[1], code: codeIn(), purpose: 'guest_loyalty' };
  assert.equal((await call('/auth/otp/verify', later, '6.6.6.6')).status, 200);
});

test('one address may ask for 20 texts an hour', async () => {
  const { ask } = await setup(300, undefined, {});
  for (let i = 0; i < 20; i += 1)
    assert.equal((await ask(`+2332600001${String(i).padStart(2, '0')}`, '5.5.5.5')).status, 202);
  assert.equal((await ask('+233260000199', '5.5.5.5')).status, 429);
});

test('a daily cap across every venue stops texts and is logged', async () => {
  const { ask, logs, guest, texts } = await setup(300, undefined, {
    ipPerHour: 10,
    globalDailyLimit: 2,
  });
  assert.equal((await ask('+233200000001', '1.1.1.1', guest('ven_a'))).status, 202);
  assert.equal((await ask('+233200000002', '1.1.1.2', guest('ven_b'))).status, 202);
  const stopped = await ask('+233200000003', '1.1.1.3', guest('ven_b'));
  assert.equal(stopped.status, 503);
  assert.equal(stopped.json.code, 'sms_busy');
  assert.ok(logs.some((event) => event.event === 'otp_global_daily_limit'));
  assert.equal(texts.length, 2);
});

test('verify itself is rate limited per phone', async () => {
  const { call } = await setup();
  const body = { phone: PHONE, code: '123456', purpose: 'guest_loyalty' };
  for (let i = 0; i < 30; i += 1) assert.equal((await call('/auth/otp/verify', body)).status, 401);
  assert.equal((await call('/auth/otp/verify', body)).status, 429);
});

test('a text that fails to send does not use up the resend gap or the daily cap', async () => {
  let down = true;
  const { ask, texts } = await setup(2, async (to, text) => {
    if (down) throw new Error('sms down');
    texts.push({ to, text });
  });
  const failed = await ask('+233200000001', '3.3.3.1');
  assert.equal(failed.status, 503);
  assert.equal(failed.json.code, 'sms_unavailable');
  down = false;
  assert.equal((await ask('+233200000001', '3.3.3.1')).status, 202);
  assert.equal((await ask('+233200000002', '3.3.3.2')).status, 202);
  assert.equal((await ask('+233200000003', '3.3.3.3')).json.code, 'sms_busy');
  assert.equal(texts.length, 2);
});

test('a code sent before a phone row exists can still be checked', async () => {
  const { call, ask, codeIn, db } = await setup();
  await ask();
  await db.delete(otpPhoneLimits);
  const wrong = await call('/auth/otp/verify', {
    phone: PHONE,
    code: wrongCode(codeIn()),
    purpose: 'guest_loyalty',
  });
  assert.equal(wrong.status, 401);
  const again = await setup();
  await again.ask();
  await again.db.delete(otpPhoneLimits);
  assert.equal(
    (
      await again.call('/auth/otp/verify', {
        phone: PHONE,
        code: again.codeIn(),
        purpose: 'guest_loyalty',
      })
    ).status,
    200,
  );
});

test('a bad number never reaches the SMS provider', async () => {
  const { ask, texts } = await setup(2);
  assert.equal((await ask('0241234567', '1.1.1.4')).status, 400);
  assert.equal(texts.length, 0);
});

test('phones and codes are hashed with their own key, not the guest-token key', async () => {
  const { db, ask } = await setup();
  assert.equal((await ask()).status, 202);
  const [code] = await db.select().from(otpCodes);
  const [limit] = await db.select().from(otpPhoneLimits);
  // The same secret signs guest tokens. Hashing with it directly would mix the two uses.
  const withTokenKey = createHmac('sha256', SECRET).update(PHONE).digest('hex');
  assert.notEqual(code!.phoneHash, withTokenKey);
  assert.equal(code!.phoneHash, limit!.phoneHash);
  assert.equal(code!.phoneHash.length, 64);
  assert.ok(!code!.phoneHash.includes('241234567'));
});
