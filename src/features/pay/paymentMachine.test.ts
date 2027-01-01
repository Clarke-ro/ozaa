import { payInitial, payTransition } from './paymentMachine';

test('a MoMo attempt waits, then only a server success is paid', () => {
  let state = payInitial;
  state = payTransition(state, { type: 'request_quote' });
  state = payTransition(state, { type: 'quote_ready' });
  state = payTransition(state, { type: 'confirm' });
  state = payTransition(state, { type: 'momo_started', reference: 'pay_1', approveBy: 180 });
  expect(state.kind).toBe('awaiting_approval');
  state = payTransition(state, { type: 'countdown_done' });
  expect(state).toEqual({ kind: 'checking', reference: 'pay_1' });
  expect(payTransition(state, { type: 'countdown_done' }).kind).toBe('checking');
  state = payTransition(state, { type: 'server_succeeded', reference: 'pay_1' });
  expect(state).toEqual({ kind: 'paid', reference: 'pay_1' });
});

test('the countdown never marks the payment failed by itself', () => {
  const waiting = payTransition(
    { kind: 'starting' },
    { type: 'momo_started', reference: 'pay_1', approveBy: 10 },
  );
  expect(payTransition(waiting, { type: 'countdown_done' }).kind).toBe('checking');
  expect(
    payTransition(waiting, { type: 'server_failed', message: 'Not enough money in the wallet.' }),
  ).toEqual({
    kind: 'failed',
    message: 'Not enough money in the wallet.',
  });
});

test('a card comes back from checkout into checking', () => {
  const opening = payTransition(
    { kind: 'starting' },
    { type: 'card_started', reference: 'pay_2', url: 'https://checkout.example/pay_2' },
  );
  const checking = payTransition(opening, { type: 'returned_from_checkout' });
  expect(payTransition(checking, { type: 'verify_still_open' }).kind).toBe('timed_out');
});

test('illegal jumps stay put', () => {
  expect(payTransition(payInitial, { type: 'confirm' })).toEqual(payInitial);
  expect(
    payTransition({ kind: 'paid', reference: 'pay_1' }, { type: 'server_failed', message: 'no' })
      .kind,
  ).toBe('paid');
});

test('landing back on the pay page with a reference goes straight to checking', () => {
  // On the web the card page is a full page away, so the screen starts fresh with only the
  // reference Paystack added to the address.
  expect(payTransition(payInitial, { type: 'resume_check', reference: 'pay_3' })).toEqual({
    kind: 'checking',
    reference: 'pay_3',
  });
  // Only from a fresh screen: a payment already under way is not replaced.
  const waiting = { kind: 'awaiting_approval', reference: 'pay_1', approveBy: 1 } as const;
  expect(payTransition(waiting, { type: 'resume_check', reference: 'pay_3' })).toEqual(waiting);
});

test('guests can cancel out of MoMo approval to try another payment method', () => {
  const waiting = { kind: 'awaiting_approval', reference: 'pay_1', approveBy: 120 } as const;
  expect(payTransition(waiting, { type: 'reset' })).toEqual(payInitial);
});

test('a rejected start from quoting, confirming or checkout moves to failed instead of locking up', () => {
  expect(
    payTransition({ kind: 'quoting' }, { type: 'start_rejected', message: 'Offline' }),
  ).toEqual({
    kind: 'failed',
    message: 'Offline',
  });
  expect(
    payTransition({ kind: 'confirming' }, { type: 'start_rejected', message: 'Offline' }),
  ).toEqual({
    kind: 'failed',
    message: 'Offline',
  });
  expect(
    payTransition(
      { kind: 'opening_checkout', reference: 'pay_2', url: 'https://checkout.example/pay_2' },
      { type: 'start_rejected', message: 'Blocked' },
    ),
  ).toEqual({
    kind: 'failed',
    message: 'Blocked',
  });
});
