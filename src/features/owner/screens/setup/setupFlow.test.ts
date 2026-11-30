import { checklist, dialogFooter, partsOf, showWelcome } from './setupFlow';

const none = { venueName: '', tableCount: 0, dishCount: 0, wifiName: '', paystack: false };

describe('checklist', () => {
  test('one row per step, in order, each done or not', () => {
    const rows = checklist({ ...none, venueName: "Mama's Kitchen", tableCount: 10 });
    expect(rows.items.map((r) => [r.step, r.done])).toEqual([
      ['venue', true],
      ['tables', true],
      ['menu', false],
      ['wifi', false],
      ['payments', false],
    ]);
    expect(rows.done).toBe(2);
  });

  test('payments is done once Paystack is connected; everything set means all done', () => {
    const rows = checklist({
      venueName: 'Bean There',
      tableCount: 4,
      dishCount: 3,
      wifiName: 'BeanGuest',
      paystack: true,
    });
    expect(rows.done).toBe(5);
    expect(rows.items.every((r) => r.done)).toBe(true);
  });

  test('a blank name or Wi-Fi does not count', () => {
    expect(checklist({ ...none, venueName: '  ', wifiName: ' ' }).done).toBe(0);
  });
});

describe('showWelcome', () => {
  test('a new venue (one step or none) is welcomed until the owner starts', () => {
    expect(showWelcome(0, false)).toBe(true);
    expect(showWelcome(1, false)).toBe(true);
    expect(showWelcome(1, true)).toBe(false);
    expect(showWelcome(2, false)).toBe(false);
  });
});

describe('partsOf', () => {
  test('the menu comes in two short parts; the others in one', () => {
    expect(partsOf('menu')).toEqual(['sections', 'dishes']);
    expect(partsOf('wifi')).toEqual(['wifi']);
  });
});

describe('dialogFooter', () => {
  test('the first part of an optional step can be skipped; the last part saves', () => {
    expect(dialogFooter('menu', 0, false)).toEqual({
      back: false,
      skip: true,
      primary: 'continue',
    });
    expect(dialogFooter('menu', 1, false)).toEqual({ back: true, skip: false, primary: 'save' });
    expect(dialogFooter('wifi', 0, false)).toEqual({ back: false, skip: true, primary: 'save' });
  });

  test('the venue and tables have no Skip', () => {
    expect(dialogFooter('venue', 0, false)).toEqual({ back: false, skip: false, primary: 'save' });
    expect(dialogFooter('tables', 0, false).skip).toBe(false);
  });

  test('payments connects Paystack, or is done when it already is', () => {
    expect(dialogFooter('payments', 0, false)).toEqual({
      back: false,
      skip: true,
      primary: 'connect',
    });
    expect(dialogFooter('payments', 0, true)).toEqual({
      back: false,
      skip: false,
      primary: 'done',
    });
  });
});
