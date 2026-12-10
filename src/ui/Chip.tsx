import {
  Pressable,
  StyleSheet,
  View,
  type AccessibilityProps,
  type AccessibilityRole,
  type Insets,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { X, type LucideIcon } from 'lucide-react-native';
import type { StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import {
  resolveChipCountStyle,
  resolveChipStyle,
  type ChipSize,
  type ChipSurface,
  type ChipVariant,
} from './chipStyle';
import { Text } from './Text';
import { useTheme } from './theme';

export type ChipProps = {
  label: string;
  selected?: boolean;
  variant?: ChipVariant;
  size?: ChipSize;
  surface?: ChipSurface;
  /** Optional count rendered as a Manage Tables bubble, or inline text when `countInline` is set. */
  count?: number | string;
  /** Render the count inline beside the label (used on slim phone filter rows and KDS chips). */
  countInline?: boolean;
  /** Semantic tone for the count badge (e.g. alert red on Floor's "Needs you"). */
  countTone?: StatusTone;
  /** Semantic tone for the chip ink itself (e.g. alert red on Kitchen's "Late"). */
  tone?: StatusTone;
  /** Leading Lucide icon, sized automatically to match the chip height. */
  icon?: LucideIcon;
  /** Show a trailing × icon for removable tags (e.g. Business categories). */
  removable?: boolean;
  /** Keep strong font weight even when unselected (e.g. Kitchen counter chips). */
  strongLabel?: boolean;
  /** Optional radius override when a layout needs rounded-rectangle chips on guest pages. */
  radius?: number;
  onPress?: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
  hitSlop?: Insets | number;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityState?: AccessibilityProps['accessibilityState'];
  'aria-selected'?: boolean;
  'aria-checked'?: boolean;
  'aria-pressed'?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * The single shared chip component for Cravins — used across filter bars (Manage Tables,
 * Reviews, Promos, Split bill), form selection chips, kitchen filters, removable category tags,
 * and storefront section chips. Colours, corners, and fonts are always inherited from Theme.
 */
export function Chip({
  label,
  selected = false,
  variant = 'filter',
  size = 'md',
  surface = 'surface',
  count,
  countInline = false,
  countTone,
  tone,
  icon: Icon,
  removable = false,
  strongLabel = false,
  radius,
  onPress,
  onLayout,
  hitSlop,
  accessibilityRole,
  accessibilityLabel,
  accessibilityState,
  'aria-selected': ariaSelected,
  'aria-checked': ariaChecked,
  'aria-pressed': ariaPressed,
  style,
}: ChipProps) {
  const theme = useTheme();
  const owner = Boolean(theme.pill);
  const ownerWide = owner && size !== 'sm';
  const hasCount = count != null;
  const hasBubble = hasCount && !countInline;
  const iconSize = size === 'lg' ? 18 : size === 'md' ? 16 : 14;

  const renderContent = (pressed: boolean) => {
    const resolved = resolveChipStyle(theme, { variant, selected, pressed, surface, tone });
    const countStyle = hasCount
      ? resolveChipCountStyle(theme, {
          selected,
          ownerWide,
          inline: countInline,
          tone: countTone ?? tone,
        })
      : null;

    return (
      <>
        {Icon ? <Icon size={iconSize} color={resolved.ink} /> : null}
        <Text
          numberOfLines={1}
          style={[
            size === 'sm' ? styles.textSm : styles.textMd,
            {
              color: resolved.ink,
              fontFamily: strongLabel ? theme.fonts.strong : resolved.font,
            },
          ]}
        >
          {label}
        </Text>
        {hasCount && countStyle ? (
          countInline ? (
            <Text
              style={[
                size === 'lg' ? styles.inlineCountLg : styles.inlineCountSm,
                {
                  color: tone ? resolved.ink : countStyle.ink,
                  opacity: tone ? 1 : countStyle.opacity,
                  fontFamily: theme.fonts.strong,
                },
              ]}
            >
              {count}
            </Text>
          ) : (
            <View
              style={[
                styles.countBubble,
                ownerWide && styles.countBubbleWide,
                { backgroundColor: countStyle.bg },
              ]}
            >
              <Text
                style={[
                  styles.countBubbleText,
                  ownerWide && styles.countBubbleTextWide,
                  { color: countStyle.ink, fontFamily: theme.fonts.strong },
                ]}
              >
                {count}
              </Text>
            </View>
          )
        ) : null}
        {removable ? <X size={14} color={resolved.ink} strokeWidth={2.5} /> : null}
      </>
    );
  };

  const baseBox = (pressed: boolean) => {
    const resolved = resolveChipStyle(theme, { variant, selected, pressed, surface, tone });
    return [
      styles.chip,
      size === 'sm' ? styles.sm : size === 'lg' ? styles.lg : styles.md,
      ownerWide && hasBubble && styles.mdWithBubble,
      {
        backgroundColor: resolved.bg,
        borderColor: resolved.border,
        borderWidth: owner || variant !== 'filter' ? 1 : StyleSheet.hairlineWidth,
        borderRadius: radius ?? resolved.radius,
      },
      style,
    ];
  };

  if (!onPress) {
    return (
      <View onLayout={onLayout} style={baseBox(false)}>
        {renderContent(false)}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole={accessibilityRole ?? 'button'}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={accessibilityState}
      aria-selected={ariaSelected}
      aria-checked={ariaChecked}
      aria-pressed={ariaPressed}
      hitSlop={hitSlop}
      onPress={onPress}
      onLayout={onLayout}
      style={({ pressed }) => baseBox(pressed)}
    >
      {({ pressed }) => renderContent(pressed)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 34 px: owner phone slim filters, removable tags, and guest pills.
  sm: {
    minHeight: 34,
    paddingHorizontal: tokens.space[3],
    gap: 6,
  },
  // 40 px: Manage Tables desktop filter chip benchmark.
  md: {
    minHeight: tokens.owner.controls.chipHeight,
    paddingHorizontal: tokens.space[4],
    gap: tokens.space[2],
  },
  mdWithBubble: {
    paddingRight: 6,
  },
  // 48 px: Kitchen summary counters and large cuisine selection chips.
  lg: {
    minHeight: tokens.owner.controls.height,
    paddingHorizontal: 20,
    gap: tokens.space[2],
  },
  textSm: { fontSize: 14, lineHeight: 18 },
  textMd: { fontSize: 15, lineHeight: 20 },
  inlineCountSm: {
    fontSize: 13,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  inlineCountLg: {
    fontSize: 17,
    lineHeight: 22,
    fontVariant: ['tabular-nums'],
  },
  countBubble: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: tokens.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBubbleWide: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: tokens.space[2],
  },
  countBubbleText: {
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  countBubbleTextWide: {
    fontSize: 13,
    lineHeight: 18,
  },
});
