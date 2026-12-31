import { Pressable, StyleSheet } from 'react-native';
import { Plus } from 'lucide-react-native';
import { ADD_GRADIENT } from '@/theme/palette';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

/**
 * The small "+ Add" button in a dish card's corner. On owner screens it is Cravins' gradient;
 * guest pages pass the venue's own colour so the button matches the rest of their page.
 */
export function AddPill({
  label,
  accessibilityLabel,
  onPress,
  color,
  compact = false,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  /** A venue's colour and the ink that reads on it; missing uses Cravins' gradient. */
  color?: { fill: string; ink: string };
  compact?: boolean;
}) {
  const theme = useTheme();
  const ink = color ? color.ink : ADD_GRADIENT.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        compact && styles.pillCompact,
        color
          ? { backgroundColor: color.fill }
          : { backgroundColor: ADD_GRADIENT.solid, backgroundImage: ADD_GRADIENT.image },
        pressed && styles.pressed,
      ]}
    >
      <Plus size={compact ? 11 : 13} color={ink} strokeWidth={2.6} />
      <Text
        style={[
          styles.label,
          compact && styles.labelCompact,
          { color: ink, fontFamily: theme.fonts.strong },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexShrink: 0,
    height: 30,
    paddingStart: 9,
    paddingEnd: 12,
    borderRadius: 10,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pillCompact: {
    height: 24,
    paddingStart: 6,
    paddingEnd: 8,
    borderRadius: 7,
    gap: 3,
  },
  pressed: { opacity: 0.85 },
  label: { fontSize: 12, lineHeight: 16 },
  labelCompact: { fontSize: 11, lineHeight: 14 },
});
