import { IN_APP_CARD_ENABLED } from '@/lib/features';
import { payMethodsFor, placeOrderPlan } from './payPick';

describe('payMethodsFor', () => {
  test('in-app card checkout is off by default (external card machines only)', () => {
    expect(IN_APP_CARD_ENABLED).toBe(false);
  });
  test('a table with cash on: MoMo and Cash only', () => {
    expect(payMethodsFor({ table: true, delivery: false, cash: true })).toEqual(['momo', 'cash']);
  });
  test('online delivery never offers cash, even when the venue takes cash', () => {
    expect(payMethodsFor({ table: false, delivery: true, cash: true })).toEqual(['momo']);
  });
  test('online pickup is paid in the app, so no cash', () => {
    expect(payMethodsFor({ table: false, delivery: false, cash: true })).toEqual(['momo']);
  });
  test('a venue that takes no cash never offers it at tables', () => {
    expect(payMethodsFor({ table: true, delivery: false, cash: false })).toEqual(['momo']);
  });
  test('in-app card appears only when explicitly enabled', () => {
    expect(
      payMethodsFor({ table: true, delivery: false, cash: true }, { inAppCard: true }),
    ).toEqual(['momo', 'cash', 'card']);
    expect(
      payMethodsFor({ table: false, delivery: true, cash: true }, { inAppCard: true }),
    ).toEqual(['momo', 'card']);
  });
});

describe('placeOrderPlan', () => {
  test('MoMo and card go to the payment page', () => {
    expect(placeOrderPlan('momo')).toBe('checkout');
    expect(placeOrderPlan('card')).toBe('checkout');
  });
  test('cash sends the order directly without starting online payment', () => {
    expect(placeOrderPlan('cash')).toBe('send');
  });
});
