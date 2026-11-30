import type { Channel } from '@/lib/api/types';
import { chowdeckState, priceRuleFrom, stillSending, SEND_WAIT_MS } from './chowdeck';

const connection = {
  mode: 'test' as const,
  merchantReference: 'mamas-osu',
  secretKeyHint: '••••9876',
  webhookUrl: 'https://api.example.com/v1/webhooks/chowdeck',
  connectedAt: '2026-11-24T10:00:00.000Z',
};
const base: Channel = {
  kind: 'chowdeck',
  enabled: false,
  priceRule: { percent: 0, roundToPesewas: 1 },
  hiddenItemIds: [],
  sync: { state: 'off', at: null, menuUpdatedAt: null, problems: [] },
  chowdeck: null,
};
const MENU = '2026-11-24T12:00:00.000Z';

describe('priceRuleFrom', () => {
  test('a whole percent from 0 to 100, with the step', () => {
    expect(priceRuleFrom('20', 50)).toEqual({ percent: 20, roundToPesewas: 50 });
    expect(priceRuleFrom(' 0 ', 100)).toEqual({ percent: 0, roundToPesewas: 100 });
  });
  test('blank means the menu price', () => {
    expect(priceRuleFrom('', 50)).toEqual({ percent: 0, roundToPesewas: 50 });
  });
  test('anything else is refused', () => {
    for (const text of ['-5', '101', '12.5', 'abc']) expect(priceRuleFrom(text, 50)).toBeNull();
  });
});

describe('chowdeckState', () => {
  test('no keys: not connected', () => {
    expect(chowdeckState(base, MENU)).toEqual({ kind: 'not_connected' });
  });
  test('keys but switched off: off', () => {
    expect(chowdeckState({ ...base, chowdeck: connection }, MENU)).toEqual({ kind: 'off' });
  });
  test('on and never sent: needs a publish', () => {
    const on = { ...base, chowdeck: connection, enabled: true };
    expect(chowdeckState(on, MENU)).toEqual({ kind: 'not_sent' });
  });
  test('sending, failed, sent and up to date, or sent but the menu changed since', () => {
    const on = { ...base, chowdeck: connection, enabled: true };
    const at = '2026-11-24T13:00:00.000Z';
    expect(
      chowdeckState(
        { ...on, sync: { state: 'pending', at, menuUpdatedAt: null, problems: [] } },
        MENU,
        Date.parse(at) + 1_000,
      ),
    ).toEqual({ kind: 'sending' });
    expect(
      chowdeckState(
        { ...on, sync: { state: 'failed', at, menuUpdatedAt: null, problems: [] } },
        MENU,
      ),
    ).toEqual({ kind: 'failed', at });
    expect(
      chowdeckState(
        { ...on, sync: { state: 'synced', at, menuUpdatedAt: MENU, problems: [] } },
        MENU,
      ),
    ).toEqual({ kind: 'sent', at });
    expect(
      chowdeckState(
        {
          ...on,
          sync: { state: 'synced', at, menuUpdatedAt: '2026-11-24T11:00:00.000Z', problems: [] },
        },
        MENU,
      ),
    ).toEqual({ kind: 'changed', at });
  });
});

describe('a send nobody finishes', () => {
  const at = '2026-11-24T13:00:00.000Z';
  const pending = { state: 'pending' as const, at, menuUpdatedAt: null, problems: [] };
  const on = { ...base, chowdeck: connection, enabled: true, sync: pending };

  test('pending for up to a minute is still sending', () => {
    expect(stillSending(pending, Date.parse(at))).toBe(true);
    expect(stillSending(pending, Date.parse(at) + SEND_WAIT_MS - 1)).toBe(true);
  });
  test('pending longer than that is waiting: no spinner, no more asking', () => {
    expect(stillSending(pending, Date.parse(at) + SEND_WAIT_MS)).toBe(false);
    expect(chowdeckState(on, MENU, Date.parse(at) + SEND_WAIT_MS)).toEqual({
      kind: 'queued',
      at,
    });
  });
  test('only a pending send can be still sending', () => {
    for (const state of ['off', 'synced', 'failed'] as const)
      expect(stillSending({ ...pending, state }, Date.parse(at))).toBe(false);
    expect(stillSending(undefined, Date.parse(at))).toBe(false);
    expect(stillSending({ ...pending, at: null }, Date.parse(at))).toBe(false);
  });
});
