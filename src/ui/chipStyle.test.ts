import { STATUS_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { cravinsOwnerDarkTheme, cravinsOwnerTheme, cravinsTheme, themeFromAccent } from './theme';
import { resolveChipCountStyle, resolveChipStyle } from './chipStyle';

describe('resolveChipStyle', () => {
  it('inherits owner sharp radius and Inter fonts for filter chips', () => {
    const off = resolveChipStyle(cravinsOwnerTheme, { variant: 'filter', selected: false });
    const on = resolveChipStyle(cravinsOwnerTheme, { variant: 'filter', selected: true });

    expect(off.radius).toBe(tokens.owner.controls.radius);
    expect(off.bg).toBe(cravinsOwnerTheme.surface);
    expect(off.border).toBe(cravinsOwnerTheme.line);
    expect(off.ink).toBe(cravinsOwnerTheme.muted);
    expect(off.font).toBe(cravinsOwnerTheme.fonts.regular);

    expect(on.bg).toBe(cravinsOwnerTheme.black);
    expect(on.border).toBe(cravinsOwnerTheme.black);
    expect(on.ink).toBe(cravinsOwnerTheme.white);
    expect(on.font).toBe(cravinsOwnerTheme.fonts.strong);
  });

  it('inherits guest pill radius, Noto Sans fonts, and custom venue accent', () => {
    const forest = themeFromAccent('#1F5C3F');
    const off = resolveChipStyle(forest, { variant: 'filter', selected: false });
    const accent = resolveChipStyle(forest, { variant: 'accent', selected: true });

    expect(off.radius).toBe(tokens.radius.full);
    expect(off.ink).toBe(forest.text);
    expect(off.font).toBe(forest.fonts.strong);

    expect(accent.bg).toBe(forest.fill);
    expect(accent.border).toBe(forest.fill);
    expect(accent.ink).toBe(forest.onFill);
    expect(accent.font).toBe(forest.fonts.strong);
  });

  it('switches surface, border, and ink cleanly in owner dark mode', () => {
    const off = resolveChipStyle(cravinsOwnerDarkTheme, { variant: 'select', selected: false });
    const on = resolveChipStyle(cravinsOwnerDarkTheme, { variant: 'select', selected: true });
    const tag = resolveChipStyle(cravinsOwnerDarkTheme, { variant: 'tag', selected: true });

    expect(off.bg).toBe(cravinsOwnerDarkTheme.surface);
    expect(off.border).toBe(cravinsOwnerDarkTheme.line);
    expect(off.ink).toBe(cravinsOwnerDarkTheme.text);

    expect(on.bg).toBe(cravinsOwnerDarkTheme.tint);
    expect(on.border).toBe(cravinsOwnerDarkTheme.ink);
    expect(on.ink).toBe(cravinsOwnerDarkTheme.badgeInk);

    expect(tag.bg).toBe(cravinsOwnerDarkTheme.tint);
    expect(tag.ink).toBe(cravinsOwnerDarkTheme.badgeInk);
  });

  it('supports wash surface and semantic alert tone ink override', () => {
    const wash = resolveChipStyle(cravinsTheme, {
      variant: 'filter',
      surface: 'wash',
      selected: false,
    });
    const alert = resolveChipStyle(cravinsOwnerTheme, {
      variant: 'select',
      selected: false,
      tone: 'alert',
    });

    expect(wash.bg).toBe(cravinsTheme.wash);
    expect(wash.border).toBe('transparent');
    expect(alert.ink).toBe(STATUS_TONES.light.alert.ink);
  });
});

describe('resolveChipCountStyle', () => {
  it('matches Manage Tables count bubbles on wide owner screens', () => {
    const active = resolveChipCountStyle(cravinsOwnerTheme, {
      selected: true,
      ownerWide: true,
    });
    const toned = resolveChipCountStyle(cravinsOwnerTheme, {
      selected: false,
      ownerWide: true,
      tone: 'alert',
    });

    expect(active).toEqual({
      bg: cravinsOwnerTheme.surface,
      ink: cravinsOwnerTheme.text,
      opacity: 1,
    });
    expect(toned).toEqual({
      bg: STATUS_TONES.light.alert.bg,
      ink: STATUS_TONES.light.alert.ink,
      opacity: 1,
    });
  });

  it('uses venue fill on active guest chips and inline muted figures on slim owner phone chips', () => {
    const guestOn = resolveChipCountStyle(cravinsTheme, {
      selected: true,
      ownerWide: false,
    });
    const slimOn = resolveChipCountStyle(cravinsOwnerTheme, {
      selected: true,
      ownerWide: false,
      inline: true,
    });

    expect(guestOn.bg).toBe(cravinsTheme.fill);
    expect(guestOn.ink).toBe(cravinsTheme.onFill);
    expect(slimOn.bg).toBe('transparent');
    expect(slimOn.ink).toBe(cravinsOwnerTheme.white);
    expect(slimOn.opacity).toBe(0.75);
  });
});
