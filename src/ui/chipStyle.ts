import { STATUS_TONES, type StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import type { Theme } from './theme';

export type ChipVariant = 'filter' | 'select' | 'accent' | 'tag';
export type ChipSize = 'sm' | 'md' | 'lg';
export type ChipSurface = 'surface' | 'wash';

export type ChipStyleResult = {
  bg: string;
  border: string;
  ink: string;
  font: string;
  radius: number;
};

/**
 * Resolves colours, corner radius and font for every chip in Cravins from the active Theme.
 * Owner screens inherit 8 px corners and Inter; guest pages inherit full pills and Noto Sans.
 * Dark mode and custom venue colours flow through automatically without screen-level overrides.
 */
export function resolveChipStyle(
  theme: Theme,
  {
    variant = 'filter',
    selected = false,
    pressed = false,
    surface = 'surface',
    tone,
  }: {
    variant?: ChipVariant;
    selected?: boolean;
    pressed?: boolean;
    surface?: ChipSurface;
    tone?: StatusTone;
  } = {},
): ChipStyleResult {
  const owner = Boolean(theme.pill);
  const radius = owner ? tokens.owner.controls.radius : tokens.radius.full;
  const toneColors = tone ? STATUS_TONES[theme.scheme][tone] : null;
  const idleBg = pressed ? theme.wash : surface === 'wash' ? theme.wash : theme.surface;
  const idleBorder = surface === 'wash' ? 'transparent' : theme.line;

  if (variant === 'tag') {
    return {
      bg: pressed ? theme.wash : theme.tint,
      border: theme.tint,
      ink: theme.badgeInk,
      font: theme.fonts.strong,
      radius,
    };
  }

  if (variant === 'accent') {
    return {
      bg: selected ? theme.fill : idleBg,
      border: selected ? theme.fill : idleBorder,
      ink: selected ? theme.onFill : (toneColors?.ink ?? theme.text),
      font: selected ? theme.fonts.strong : theme.fonts.regular,
      radius,
    };
  }

  if (variant === 'select') {
    return {
      bg: selected ? theme.tint : idleBg,
      border: selected ? theme.ink : idleBorder,
      ink: toneColors?.ink ?? (selected ? theme.badgeInk : theme.text),
      font: selected ? theme.fonts.strong : theme.fonts.regular,
      radius,
    };
  }

  // Default: 'filter' (Manage Tables benchmark — solid black active fill, crisp white text).
  return {
    bg: selected ? theme.black : idleBg,
    border: selected ? theme.black : idleBorder,
    ink: selected ? theme.white : (toneColors?.ink ?? (owner ? theme.muted : theme.text)),
    font: selected || !owner ? theme.fonts.strong : theme.fonts.regular,
    radius,
  };
}

export type ChipCountStyleResult = {
  bg: string;
  ink: string;
  opacity: number;
};

/**
 * Resolves the count bubble or inline count inside a chip.
 * Wide owner chips match Manage Tables (white circle on active black chip, stage tint on idle).
 * Slim phone owner chips show plain figures so more filters fit on one row.
 */
export function resolveChipCountStyle(
  theme: Theme,
  {
    selected = false,
    ownerWide = false,
    inline = false,
    tone,
  }: {
    selected?: boolean;
    ownerWide?: boolean;
    inline?: boolean;
    tone?: StatusTone;
  } = {},
): ChipCountStyleResult {
  const toneColors = tone ? STATUS_TONES[theme.scheme][tone] : null;

  if (inline) {
    return {
      bg: 'transparent',
      ink: selected ? theme.white : (toneColors?.ink ?? theme.meta),
      opacity: selected ? 0.75 : 1,
    };
  }

  if (ownerWide) {
    return {
      bg: selected ? theme.surface : (toneColors?.bg ?? theme.wash),
      ink: selected ? theme.text : (toneColors?.ink ?? theme.text),
      opacity: 1,
    };
  }

  return {
    bg: selected ? theme.fill : theme.wash,
    ink: selected ? theme.onFill : theme.muted,
    opacity: 1,
  };
}
