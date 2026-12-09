import { contrast } from '@/features/theming';
import { NEUTRALS, PLAN_FREE_CHAIR, PLAN_TONES, STATUS_TONES, type StatusTone } from './palette';

// Body text is 15-17 px, so every text role needs 4.5:1 on both surfaces it sits on.
describe.each(['light', 'dark'] as const)('%s neutrals', (scheme) => {
  const n = NEUTRALS[scheme];
  const grounds = { bg: n.bg, surface: n.surface };

  it.each(['text', 'muted', 'meta', 'ink', 'success', 'error', 'warning'] as const)(
    '%s reads at 4.5:1 on bg and surface',
    (role) => {
      for (const ground of Object.values(grounds)) {
        expect(contrast(n[role], ground)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it('badge ink reads at 4.5:1 on its tint', () => {
    expect(contrast(n.badgeInk, n.tint)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['success', 'successTint'],
    ['error', 'errorTint'],
    ['warning', 'warningTint'],
  ] as const)('%s text reads at 4.5:1 on %s', (ink, tint) => {
    expect(contrast(n[ink], n[tint])).toBeGreaterThanOrEqual(4.5);
  });

  it('separators stay visible but quiet', () => {
    expect(contrast(n.line, n.surface)).toBeGreaterThan(1.15);
    expect(contrast(n.line, n.surface)).toBeLessThan(3);
  });
});

it('dark text is off-white, not pure white, and dark surfaces are not pure black', () => {
  expect(NEUTRALS.dark.text).not.toBe('#FFFFFF');
  expect(NEUTRALS.dark.surface).not.toBe('#000000');
});

// Tinted action buttons ("Start cooking", "On my way") carry a 15 px label on their tint.
describe.each(['light', 'dark'] as const)('%s status tones', (scheme) => {
  it.each(Object.keys(STATUS_TONES[scheme]) as StatusTone[])('%s ink reads at 4.5:1', (tone) => {
    const { bg, ink } = STATUS_TONES[scheme][tone];
    expect(contrast(ink, bg)).toBeGreaterThanOrEqual(4.5);
  });
});

// Floor plan (Clarke's picture, 9 Dec 2026). Table names are 13-14 px text, so 4.5:1 on the fill;
// chairs and legend dots are shapes, so 3:1 on the plan's white card.
describe.each(['light', 'dark'] as const)('%s floor plan tones', (scheme) => {
  const tones = PLAN_TONES[scheme];
  const card = NEUTRALS[scheme].surface;

  it.each(['available', 'reserved', 'onDine'] as const)('%s text reads on its fill', (look) => {
    expect(contrast(tones[look].ink, tones[look].fill)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['available', 'reserved', 'onDine'] as const)('%s chairs show on the plan', (look) => {
    expect(contrast(tones[look].chair, card)).toBeGreaterThanOrEqual(3);
  });

  it('free chairs show on the plan', () => {
    expect(contrast(PLAN_FREE_CHAIR[scheme], card)).toBeGreaterThanOrEqual(3);
  });
});
