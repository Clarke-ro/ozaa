import { ownerPollMs } from './pollMs';

describe('ownerPollMs', () => {
  it('checks every 30 s while the stream is live', () => {
    expect(ownerPollMs('live')).toBe(30_000);
  });

  it('checks every 5 s while it connects or is down', () => {
    expect(ownerPollMs('connecting')).toBe(5_000);
    expect(ownerPollMs('down')).toBe(5_000);
  });

  it('keeps a slower screen at its own pace when the stream is down', () => {
    expect(ownerPollMs('down', 15_000)).toBe(15_000);
    expect(ownerPollMs('live', 15_000)).toBe(30_000);
  });
});
