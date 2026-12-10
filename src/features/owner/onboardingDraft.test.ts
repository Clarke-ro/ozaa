import {
  buildOnboardingPayload,
  defaultOnboardingDraft,
  isDraftReadyToLaunch,
  isStepValid,
  type OnboardingDraft,
} from './onboardingDraft';

function filledDraft(over: Partial<OnboardingDraft> = {}): OnboardingDraft {
  return {
    ...defaultOnboardingDraft(),
    firstName: 'Kwame',
    venueName: 'Osu Grill House',
    businessName: 'Osu Grill Group',
    description: 'Smoky charcoal grills and fresh drinks in Osu.',
    phone: '024 123 4567',
    category: 'restaurant',
    cuisines: ['Ghanaian', 'Grills'],
    accent: '#0F7A55',
    area: 'Osu, Accra',
    street: 'Oxford Street',
    slug: 'osu-grill-house',
    hoursPreset: 'lunch_dinner',
    orderChannels: ['qr_tables', 'counter', 'online'],
    starterTables: 8,
    completed: { profile: true, branding: true, location: true, ops: true },
    ...over,
  };
}

describe('onboardingDraft validation and payload builder', () => {
  it('validates each sub-step of profile and location before advancing', () => {
    const empty = defaultOnboardingDraft();
    expect(isStepValid(empty, 'profile', 0)).toBe(false);
    expect(isStepValid(empty, 'profile', 1)).toBe(false);
    expect(isStepValid(empty, 'profile', 2)).toBe(true);
    expect(isStepValid(empty, 'location', 0)).toBe(false);
    expect(isStepValid(empty, 'location', 1)).toBe(false);

    const ready = filledDraft();
    expect(isStepValid(ready, 'profile', 0)).toBe(true);
    expect(isStepValid(ready, 'profile', 1)).toBe(true);
    expect(isStepValid(ready, 'location', 0)).toBe(true);
    expect(isStepValid(ready, 'location', 1)).toBe(true);
    expect(isStepValid(filledDraft({ slug: 'owner' }), 'location', 1)).toBe(false);
  });

  it('requires all 4 checklist items completed and valid before launch', () => {
    expect(isDraftReadyToLaunch(defaultOnboardingDraft())).toBe(false);
    expect(
      isDraftReadyToLaunch(
        filledDraft({ completed: { profile: true, branding: false, location: true, ops: true } }),
      ),
    ).toBe(false);
    expect(isDraftReadyToLaunch(filledDraft())).toBe(true);
  });

  it('builds a clean OnboardingInput payload with normalized Ghana phone, slug, and optional fields', () => {
    const payload = buildOnboardingPayload(filledDraft());
    expect(payload).toEqual({
      firstName: 'Kwame',
      venueName: 'Osu Grill House',
      businessName: 'Osu Grill Group',
      description: 'Smoky charcoal grills and fresh drinks in Osu.',
      phone: '+233241234567',
      category: 'restaurant',
      cuisines: ['Ghanaian', 'Grills'],
      accent: '#0F7A55',
      area: 'Osu, Accra',
      street: 'Oxford Street',
      slug: 'osu-grill-house',
      hoursPreset: 'lunch_dinner',
      orderChannels: ['qr_tables', 'counter', 'online'],
      starterTables: 8,
    });
  });

  it('returns null payload when phone or slug is invalid', () => {
    expect(buildOnboardingPayload(filledDraft({ phone: '123' }))).toBeNull();
    expect(buildOnboardingPayload(filledDraft({ slug: 'api' }))).toBeNull();
  });
});
