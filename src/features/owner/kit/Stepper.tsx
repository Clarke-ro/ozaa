import { Pressable, StyleSheet, View } from 'react-native';
import { Minus, Plus } from 'lucide-react-native';
import { hapticSelection } from '@/lib/haptics';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

/** − value + control for small whole numbers. Screen readers can swipe up and down to change it. */
export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  unit,
  step = 1,
  compact = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  /** Shown after the number, e.g. "min" or "km". */
  unit?: string;
  /** How far one tap moves, e.g. 5 for minutes. */
  step?: number;
  /** Tighter 28 px control for compact 5-column Register dish cards (above WCAG 24 px minimum). */
  compact?: boolean;
}) {
  const theme = useTheme();
  const set = (n: number) => {
    const next = Math.min(max, Math.max(min, n));
    if (next === value) return;
    void hapticSelection();
    onChange(next);
  };
  const iconSize = compact ? 14 : 18;
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      onAccessibilityAction={(e) =>
        set(e.nativeEvent.actionName === 'increment' ? value + step : value - step)
      }
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      style={[styles.wrap, { borderColor: theme.line }]}
    >
      <Pressable
        onPress={() => set(value - step)}
        disabled={value <= min}
        style={compact ? styles.btnCompact : styles.btn}
        importantForAccessibility="no"
      >
        <Minus size={iconSize} color={value <= min ? theme.meta : theme.text} />
      </Pressable>
      <Text variant="body-strong" style={compact ? styles.valueCompact : styles.value}>
        {unit ? `${value} ${unit}` : value}
      </Text>
      <Pressable
        onPress={() => set(value + step)}
        disabled={value >= max}
        style={compact ? styles.btnCompact : styles.btn}
        importantForAccessibility="no"
      >
        <Plus size={iconSize} color={value >= max ? theme.meta : theme.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
  btn: {
    width: tokens.touchTarget,
    height: tokens.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnCompact: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { minWidth: 28, textAlign: 'center', fontVariant: ['tabular-nums'] },
  valueCompact: {
    minWidth: 20,
    fontSize: 13,
    lineHeight: 17,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
