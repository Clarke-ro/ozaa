import { nextRetryMs } from './retry';

describe('nextRetryMs', () => {
  it('doubles from 1 s', () => {
    expect([0, 1, 2, 3].map(nextRetryMs)).toEqual([1_000, 2_000, 4_000, 8_000]);
  });

  it('stops at 30 s', () => {
    expect(nextRetryMs(5)).toBe(30_000);
    expect(nextRetryMs(50)).toBe(30_000);
  });

  it('treats a negative attempt as the first', () => {
    expect(nextRetryMs(-1)).toBe(1_000);
  });
});
