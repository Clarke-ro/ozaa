import { EVENTS_ENABLED, RESERVATIONS_ENABLED } from '@/lib/features';
import { isServiceFlaggedOff } from './serviceFlags';

describe('isServiceFlaggedOff', () => {
  test('hides reserve when RESERVATIONS_ENABLED is false and events when EVENTS_ENABLED is false', () => {
    expect(RESERVATIONS_ENABLED).toBe(false);
    expect(EVENTS_ENABLED).toBe(false);
    expect(isServiceFlaggedOff('reserve')).toBe(true);
    expect(isServiceFlaggedOff('events')).toBe(true);
  });

  test('never hides active guest services', () => {
    for (const id of [
      'menu',
      'status',
      'pay',
      'wifi',
      'loyalty',
      'offers',
      'review',
      'play',
      'feedback',
      'about',
    ]) {
      expect(isServiceFlaggedOff(id)).toBe(false);
    }
  });

  test('honors explicit overrides so turning flags on later reveals each service', () => {
    expect(isServiceFlaggedOff('reserve', { reservations: true, events: false })).toBe(false);
    expect(isServiceFlaggedOff('events', { reservations: false, events: true })).toBe(false);
    expect(isServiceFlaggedOff('reserve', { reservations: false, events: true })).toBe(true);
    expect(isServiceFlaggedOff('events', { reservations: true, events: false })).toBe(true);
  });
});
