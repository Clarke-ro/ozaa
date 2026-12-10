import { tokens } from '@/theme/tokens';
import { cravinsOwnerDarkTheme, cravinsOwnerTheme, cravinsTheme, themeFromAccent } from './theme';
import { cardSurface } from './cardSurface';

describe('cardSurface', () => {
  it('matches the Analytics Panel flat bordered card benchmark in light and dark mode', () => {
    const light = cardSurface(cravinsOwnerTheme);
    const dark = cardSurface(cravinsOwnerDarkTheme);

    expect(light).toEqual({
      backgroundColor: cravinsOwnerTheme.surface,
      borderColor: cravinsOwnerTheme.line,
      borderWidth: 1,
      borderRadius: tokens.radius.lg,
      borderCurve: 'continuous',
    });

    expect(dark).toEqual({
      backgroundColor: cravinsOwnerDarkTheme.surface,
      borderColor: cravinsOwnerDarkTheme.line,
      borderWidth: 1,
      borderRadius: tokens.radius.lg,
      borderCurve: 'continuous',
    });
  });

  it('keeps dark-mode elevated cards flat without drop shadows', () => {
    const lightElevated = cardSurface(cravinsTheme, 'elevated');
    const darkElevated = cardSurface(cravinsOwnerDarkTheme, 'elevated');

    expect(lightElevated.shadowOpacity).toBeGreaterThan(0);
    expect(darkElevated.shadowOpacity).toBeUndefined();
    expect(darkElevated.borderColor).toBe(cravinsOwnerDarkTheme.line);
  });

  it('inherits venue accent on selected cards and error ink on alert cards', () => {
    const forest = themeFromAccent('#1F5C3F');
    const selected = cardSurface(forest, 'selected');
    const alert = cardSurface(cravinsOwnerTheme, 'alert');
    const wash = cardSurface(cravinsOwnerTheme, 'wash');

    expect(selected.borderColor).toBe(forest.fill);
    expect(selected.borderWidth).toBe(1.5);
    expect(alert.borderColor).toBe(cravinsOwnerTheme.error);
    expect(alert.borderWidth).toBe(1.5);
    expect(wash.backgroundColor).toBe(cravinsOwnerTheme.wash);
    expect(wash.borderWidth).toBe(0);
  });
});
