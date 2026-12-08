import { createContext, useContext } from 'react';
import { ActivityIndicator, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { hapticImpactLight } from '@/lib/haptics';
import { STATUS_TONES, type StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { PressableScale } from './PressableScale';
import { Text } from './Text';
import { useTheme } from './theme';

type Tone = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'tinted';

/**
 * Slim buttons for a phone's page header: 40 px instead of 48, with a 14 px label, so the
 * title row stays light (Clarke, 2026-11-14). PageHeader turns it on; nothing else needs to.
 */
export const SlimButtons = createContext(false);
type Size = 'lg' | 'md';

export function Button({
  label,
  onPress,
  tone = 'primary',
  size = 'lg',
  disabled,
  loading,
  style,
  accessibilityHint,
  tint = 'order',
  labelColor,
}: {
  label: string;
  onPress: () => void;
  tone?: Tone;
  size?: Size;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  /** With tone "tinted": the stage colour, e.g. "info" for "Mark ready" (STATUS_TONES). */
  tint?: StatusTone;
  /** For a button whose background is set through `style`, e.g. the black "Print all". */
  labelColor?: string;
}) {
  const theme = useTheme();
  const slim = useContext(SlimButtons);
  const off = disabled || loading;
  const status = STATUS_TONES[theme.scheme][tint];
  const filled = tone === 'primary' || tone === 'destructive';
  // A red button's label is the page colour: white in light mode, near-black on the lighter
  // dark-mode red. Never the venue's on-accent colour, which is dark for a yellow venue.
  // palette.test.ts checks error against bg at 4.5:1 in both schemes.
  const destructiveInk = theme.white;
  const ink =
    off && filled
      ? theme.meta
      : tone === 'destructive'
        ? destructiveInk
        : filled
          ? theme.onFill
          : tone === 'tinted'
            ? status.ink
            : theme.text;
  const labelInk = labelColor ?? ink;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      aria-disabled={off}
      aria-busy={loading}
      disabled={off}
      onPress={() => {
        // A light tap only on the filled action; secondary taps stay quiet.
        if (filled) void hapticImpactLight();
        onPress();
      }}
      style={({ pressed }) => [
        styles.base,
        { minHeight: tokens.button.height[size] },
        // The owner app's buttons: 48 px tall, 8 px corners, a light grey edge when secondary.
        theme.pill && {
          minHeight: tokens.owner.controls.height,
          borderRadius: tokens.owner.controls.radius,
          paddingHorizontal: tokens.space[5],
        },
        slim && { minHeight: 40, paddingHorizontal: tokens.space[4], paddingVertical: 0 },
        tone === 'primary' && { backgroundColor: pressed ? theme.pressed : theme.fill },
        tone === 'destructive' && { backgroundColor: theme.error, opacity: pressed ? 0.85 : 1 },
        tone === 'secondary' && {
          backgroundColor: pressed ? theme.wash : theme.surface,
          borderWidth: theme.pill ? 1 : 1.5,
          borderColor: theme.pill ? theme.line : theme.black,
        },
        tone === 'tinted' && { backgroundColor: status.bg, opacity: pressed ? 0.8 : 1 },
        tone === 'ghost' && { backgroundColor: pressed ? theme.wash : 'transparent' },
        off && filled && { backgroundColor: theme.wash },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={labelInk} />
      ) : (
        <Text
          variant="button"
          style={[
            { color: labelInk, textAlign: 'center' },
            slim && { fontSize: 14, lineHeight: 18 },
          ]}
        >
          {label}
        </Text>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: tokens.radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: tokens.space[4],
    paddingVertical: tokens.space[2],
  },
});
