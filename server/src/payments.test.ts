import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PaystackError, type Paystack } from './paystack.ts';
import { Problem } from './http/problem.ts';
import { paymentStore } from './db/paymentStore.ts';
import { testDbWithOrder as testDb } from './db/testDb.ts';
import { paymentService } from './payments.ts';
import type { PaystackTransaction } from './status.ts';

const charge = {
  orderId: 'ord_1',
  venueSlug: 'bean-there',
  quoteId: null,
  amountPesewas: 14_300,
  tipPesewas: 1_300,
  feePesewas: 0,
};

function fakePaystack(verify: () => PaystackTransaction) {
  const calls: string[] = [];
  const paystack: Paystack = {
    chargeMomo: async (input) => {
      calls.push(`charge ${input.phone} ${input.provider} ${input.amountPesewas}`);
      return {
        status: 'pay_offline',
        reference: input.reference,
        display_text: 'Approve on your phone',
      };
    },
    initializeCheckout: async (input) => {
      calls.push(`card ${input.callbackUrl}`);
      return { authorization_url: 'https://checkout.paystack.com/abc', reference: input.reference };
    },
    checkKey: async () => undefined,
    verify: async () => {
      calls.push('verify');
      return verify();
    },
  };
  return { paystack, calls };
}

async function service(verify: () => PaystackTransaction, start = 0) {
  let clock = start;
  const fake = fakePaystack(verify);
  const svc = paymentService({
    paystackFor: async () => ({ paystack: fake.paystack, secret: 'sk_test_venue', testMode: true }),
    store: paymentStore(await testDb()),
    siteUrl: 'https://cravins-app.vercel.app/',
    now: () => clock,
    newReference: () => 'pay_1',
  });
  return { svc, calls: fake.calls, tick: (ms: number) => (clock += ms) };
}

const pending = () => ({ status: 'ongoing', amount: 14_300, currency: 'GHS' });

test('a slow Paystack check leaves the payment as it was, and a slow charge stays pending', async () => {
  const { svc, tick } = await service(() => {
    throw new PaystackError('Paystack took too long. Try again.', 503);
  });
  const started = await svc.start({ charge, method: 'card' }, 'key-1');
  tick(5_000);
  const still = await svc.get('pay_1');
  assert.equal(still?.status, 'open_url');
  assert.equal(still?.reference, started.reference);

  let clock = 0;
  const slow: Paystack = {
    chargeMomo: async () => {
      throw new PaystackError('Paystack took too long. Try again.', 503);
    },
    initializeCheckout: async () => ({
      authorization_url: 'https://checkout.paystack.com/abc',
      reference: 'x',
    }),
    checkKey: async () => undefined,
    verify: async () => pending(),
  };
  const again = paymentService({
    paystackFor: async () => ({ paystack: slow, secret: 'sk_test_venue', testMode: true }),
    store: paymentStore(await testDb()),
    siteUrl: 'https://cravins-app.vercel.app/',
    now: () => clock,
    newReference: () => 'pay_slow',
  });
  const input = {
    charge,
    method: 'momo' as const,
    momo: { phone: '+233241234567', provider: 'mtn' as const },
  };
  await assert.rejects(
    again.start(input, 'key-slow'),
    (error: Problem) => error instanceof Problem && error.status === 503,
  );
  const saved = await again.start(input, 'key-slow');
  assert.equal(saved.status, 'pending');
});

test('MoMo starts pay_offline with 180 seconds to approve', async () => {
  const { svc, calls } = await service(pending);
  const p = await svc.start(
    { charge, method: 'momo', momo: { phone: '+233241234567', provider: 'mtn' } },
    'key-1',
  );
  assert.equal(p.status, 'pay_offline');
  assert.equal(p.displayText, 'Approve on your phone');
  assert.equal(p.approveBy, new Date(180_000).toISOString());
  assert.equal(p.testMode, true);
  assert.deepEqual(calls, ['charge +233241234567 mtn 14300']);
});

test('a card goes to Paystack checkout and comes back to the venue pay page', async () => {
  const { svc, calls } = await service(pending);
  const p = await svc.start({ charge, method: 'card' }, 'key-1');
  assert.equal(p.status, 'open_url');
  assert.equal(p.authorizationUrl, 'https://checkout.paystack.com/abc');
  assert.equal(p.approveBy, null);
  assert.deepEqual(calls, ['card https://cravins-app.vercel.app/bean-there/pay']);
});

test('the same Idempotency-Key never charges twice', async () => {
  const { svc, calls } = await service(pending);
  const input = {
    charge,
    method: 'momo' as const,
    momo: { phone: '+233241234567', provider: 'mtn' as const },
  };
  const a = await svc.start(input, 'key-1');
  const b = await svc.start(input, 'key-1');
  assert.equal(a.reference, b.reference);
  assert.equal(calls.length, 1);
});

test('verify with Paystack success and the right amount is paid', async () => {
  const { svc } = await service(() => ({ status: 'success', amount: 14_300, currency: 'GHS' }));
  await svc.start({ charge, method: 'card' }, 'key-1');
  const p = await svc.verify('pay_1');
  assert.equal(p?.status, 'succeeded');
  assert.ok(p?.paidAt);
});

test('a success for another amount is never paid', async () => {
  const { svc } = await service(() => ({ status: 'success', amount: 100, currency: 'GHS' }));
  await svc.start({ charge, method: 'card' }, 'key-1');
  const p = await svc.verify('pay_1');
  assert.equal(p?.status, 'failed');
});

test('GET asks Paystack again only every few seconds while the payment is open', async () => {
  const { svc, calls, tick } = await service(pending);
  await svc.start(
    { charge, method: 'momo', momo: { phone: '+233241234567', provider: 'mtn' } },
    'key-1',
  );
  await svc.get('pay_1');
  tick(4_000);
  await svc.get('pay_1');
  assert.equal(calls.filter((c) => c === 'verify').length, 0);
  tick(1_000);
  await svc.get('pay_1');
  assert.equal(calls.filter((c) => c === 'verify').length, 1);
});

test('a finished payment never changes again, whatever comes later', async () => {
  let answer: PaystackTransaction = { status: 'success', amount: 14_300, currency: 'GHS' };
  const { svc } = await service(() => answer);
  await svc.start({ charge, method: 'card' }, 'key-1');
  await svc.verify('pay_1');
  answer = { status: 'failed', amount: 14_300, currency: 'GHS' };
  assert.equal((await svc.verify('pay_1'))?.status, 'succeeded');
  assert.equal((await svc.fromWebhook('pay_1', answer))?.status, 'succeeded');
});

test('an unknown reference is null, and webhooks for it are ignored', async () => {
  const { svc } = await service(pending);
  assert.equal(await svc.get('nope'), null);
  assert.equal(await svc.fromWebhook('nope', pending()), null);
});

test('a card payer who came back early and then paid is still paid', async () => {
  let answer: PaystackTransaction = { status: 'abandoned', amount: 14_300, currency: 'GHS' };
  const { svc } = await service(() => answer);
  await svc.start({ charge, method: 'card' }, 'key-1');
  // Back in the app before paying: Paystack says abandoned.
  assert.equal((await svc.verify('pay_1'))?.status, 'abandoned');
  // They go back to Paystack's page and pay. The money moved, so the payment must count.
  answer = { status: 'success', amount: 14_300, currency: 'GHS' };
  assert.equal((await svc.fromWebhook('pay_1', answer))?.status, 'succeeded');
});

test('after abandoned, a success for the wrong amount is still not paid', async () => {
  const { svc } = await service(() => ({ status: 'abandoned', amount: 14_300, currency: 'GHS' }));
  await svc.start({ charge, method: 'card' }, 'key-1');
  await svc.verify('pay_1');
  const late = await svc.fromWebhook('pay_1', { status: 'success', amount: 100, currency: 'GHS' });
  assert.equal(late?.status, 'failed');
});

test('two taps at the same moment with one Idempotency-Key charge once', async () => {
  const { svc, calls } = await service(pending);
  const input = {
    charge,
    method: 'momo' as const,
    momo: { phone: '+233241234567', provider: 'mtn' as const },
  };
  const [a, b] = await Promise.all([svc.start(input, 'key-1'), svc.start(input, 'key-1')]);
  assert.equal(a.reference, b.reference);
  assert.equal(calls.length, 1);
});

test('Telecel (vod) MoMo routes to Paystack checkout for OTP instead of hanging on pay_offline', async () => {
  const { svc, calls } = await service(pending);
  const p = await svc.start(
    { charge, method: 'momo', momo: { phone: '+233201234567', provider: 'vod' } },
    'key-vod',
  );
  assert.equal(p.status, 'open_url');
  assert.equal(p.authorizationUrl, 'https://checkout.paystack.com/abc');
  assert.deepEqual(calls, ['card https://cravins-app.vercel.app/bean-there/pay']);
});

test('chargeMomo handles failed, open_url, and send_otp replies cleanly', async () => {
  const cases: {
    reply: { status: string; display_text?: string; url?: string };
    expectStatus: string;
  }[] = [
    { reply: { status: 'failed', display_text: 'Insufficient funds' }, expectStatus: 'failed' },
    { reply: { status: 'send_otp', display_text: 'Enter OTP' }, expectStatus: 'failed' },
    {
      reply: { status: 'open_url', url: 'https://checkout.paystack.com/otp' },
      expectStatus: 'open_url',
    },
  ];
  for (let i = 0; i < cases.length; i += 1) {
    const c = cases[i]!;
    const paystack: Paystack = {
      chargeMomo: async (input) => ({ reference: input.reference, ...c.reply }),
      initializeCheckout: async (input) => ({
        authorization_url: 'https://checkout.paystack.com/x',
        reference: input.reference,
      }),
      checkKey: async () => undefined,
      verify: async () => pending(),
    };
    const svc = paymentService({
      paystackFor: async () => ({ paystack, secret: 'sk_test_venue', testMode: true }),
      store: paymentStore(await testDb()),
      siteUrl: 'https://cravins-app.vercel.app/',
      now: () => 0,
      newReference: () => `pay_case_${i}`,
    });
    const p = await svc.start(
      { charge, method: 'momo', momo: { phone: '+233241234567', provider: 'mtn' } },
      `key-case-${i}`,
    );
    assert.equal(p.status, c.expectStatus);
  }
});

/** A service whose Paystack fails the first charge call in a chosen way, then answers verify as told. */
async function flaky(chargeError: unknown, verify: () => PaystackTransaction | Promise<PaystackTransaction>) {
  let clock = 0;
  const paystack: Paystack = {
    chargeMomo: async () => {
      throw chargeError;
    },
    initializeCheckout: async () => {
      throw chargeError;
    },
    checkKey: async () => undefined,
    verify: async () => verify(),
  };
  const svc = paymentService({
    paystackFor: async () => ({ paystack, secret: 'sk_test_venue', testMode: true }),
    store: paymentStore(await testDb()),
    siteUrl: 'https://cravins-app.vercel.app/',
    now: () => clock,
    newReference: () => 'pay_flaky',
  });
  return { svc, tick: (ms: number) => (clock += ms) };
}

const momoInput = {
  charge,
  method: 'momo' as const,
  momo: { phone: '+233241234567', provider: 'mtn' as const },
};
const is503 = (error: Problem) => error instanceof Problem && error.status === 503;

test('a dropped connection to Paystack keeps the payment pending, and a later success pays it', async () => {
  // Paystack may have got the request before the connection dropped: we can't call that a failure.
  const reset = Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } });
  for (const input of [momoInput, { charge, method: 'card' as const }]) {
    let answer: PaystackTransaction = pending();
    const { svc } = await flaky(reset, () => answer);
    await assert.rejects(svc.start(input, 'key-reset'), is503);
    assert.equal((await svc.start(input, 'key-reset')).status, 'pending');
    answer = { status: 'success', amount: 14_300, currency: 'GHS' };
    assert.equal((await svc.verify('pay_flaky'))?.status, 'succeeded');
  }
});

test('a Paystack server error (5xx) or an odd reply keeps the payment pending', async () => {
  for (const error of [new PaystackError('Bad gateway', 502), new PaystackError('Oops', 500), new Error('Unexpected shape')]) {
    const { svc } = await flaky(error, pending);
    await assert.rejects(svc.start(momoInput, 'key-5xx'), is503);
    assert.equal((await svc.start(momoInput, 'key-5xx')).status, 'pending');
    const { svc: webhooked } = await flaky(error, pending);
    await assert.rejects(webhooked.start(momoInput, 'key-5xx'), is503);
    const paid = await webhooked.fromWebhook('pay_flaky', { status: 'success', amount: 14_300, currency: 'GHS' });
    assert.equal(paid?.status, 'succeeded');
  }
});

test('a charge Paystack refused outright (4xx) is failed', async () => {
  const { svc } = await flaky(new PaystackError('Invalid phone number', 400), pending);
  const p = await svc.start(momoInput, 'key-400');
  assert.equal(p.status, 'failed');
  assert.equal(p.failureReason, 'Invalid phone number');
});

test('Paystack said success but the check dropped: the payment stays pending, not failed', async () => {
  let clock = 0;
  let verifyFails = true;
  const paystack: Paystack = {
    chargeMomo: async (input) => ({ status: 'success', reference: input.reference }),
    initializeCheckout: async () => ({ authorization_url: 'https://checkout.paystack.com/x', reference: 'x' }),
    checkKey: async () => undefined,
    verify: async () => {
      if (verifyFails) throw new TypeError('fetch failed');
      return { status: 'success', amount: 14_300, currency: 'GHS' };
    },
  };
  const svc = paymentService({
    paystackFor: async () => ({ paystack, secret: 'sk_test_venue', testMode: true }),
    store: paymentStore(await testDb()),
    siteUrl: 'https://cravins-app.vercel.app/',
    now: () => clock,
    newReference: () => 'pay_ok',
  });
  const p = await svc.start(momoInput, 'key-ok');
  assert.equal(p.status, 'pending');
  verifyFails = false;
  clock += 5_000;
  assert.equal((await svc.get('pay_ok'))?.status, 'succeeded');
});

test('a payment we marked failed is still paid when Paystack later confirms the right amount', async () => {
  let answer: PaystackTransaction = { status: 'failed', amount: 14_300, currency: 'GHS', gateway_response: 'Declined' };
  const { svc } = await service(() => answer);
  await svc.start({ charge, method: 'card' }, 'key-1');
  assert.equal((await svc.verify('pay_1'))?.status, 'failed');
  // The guest tried again on Paystack's page and the money moved: it must count.
  answer = { status: 'success', amount: 14_300, currency: 'GHS' };
  assert.equal((await svc.fromWebhook('pay_1', answer))?.status, 'succeeded');
});

test('a payment we marked failed stays failed on a success for the wrong amount or currency', async () => {
  const { svc } = await service(() => ({ status: 'failed', amount: 14_300, currency: 'GHS' }));
  await svc.start({ charge, method: 'card' }, 'key-1');
  await svc.verify('pay_1');
  assert.equal((await svc.fromWebhook('pay_1', { status: 'success', amount: 100, currency: 'GHS' }))?.status, 'failed');
  assert.equal((await svc.fromWebhook('pay_1', { status: 'success', amount: 14_300, currency: 'USD' }))?.status, 'failed');
  assert.equal((await svc.fromWebhook('pay_1', { status: 'ongoing', amount: 14_300, currency: 'GHS' }))?.status, 'failed');
});

test('a pending payment Paystack has no record of is failed only after two minutes', async () => {
  const { svc, tick } = await flaky(new TypeError('fetch failed'), () => {
    throw new PaystackError('Transaction reference not found', 400);
  });
  await assert.rejects(svc.start(momoInput, 'key-none'), is503);
  tick(30_000);
  assert.equal((await svc.verify('pay_flaky'))?.status, 'pending');
  tick(2 * 60_000);
  const late = await svc.verify('pay_flaky');
  assert.equal(late?.status, 'failed');
});
