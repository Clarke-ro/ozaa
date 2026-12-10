import { isReservedSlug, isValidSlug, slugifyVenueName } from './onboarding';

describe('onboarding slug rules', () => {
  it('slugifies venue names into clean URL slugs', () => {
    expect(slugifyVenueName("Mama's Kitchen!")).toBe('mama-s-kitchen');
    expect(slugifyVenueName('  Osu Grill House  ')).toBe('osu-grill-house');
    expect(slugifyVenueName('Café 233 & Bar')).toBe('caf-233-bar');
  });

  it('rejects reserved and malformed slugs', () => {
    expect(isReservedSlug('owner')).toBe(true);
    expect(isReservedSlug('api')).toBe(true);
    expect(isValidSlug('owner')).toBe(false);
    expect(isValidSlug('a')).toBe(false);
    expect(isValidSlug('bad slug')).toBe(false);
    expect(isValidSlug('osu-grill-house')).toBe(true);
  });
});
