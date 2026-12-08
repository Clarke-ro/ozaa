import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AlarmClock, CheckCheck, ClipboardList, Flame } from 'lucide-react-native';
import { hapticSelection } from '@/lib/haptics';
import { STATUS_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import type { KitchenFilter } from '../../kitchen/kitchenGrid';

type Chip = Exclude<KitchenFilter, 'all'>;
const CHIPS: readonly Chip[] = ['toCook', 'cooking', 'late', 'done'];
const ICON = { toCook: ClipboardList, cooking: Flame, late: AlarmClock, done: CheckCheck } as const;

/**
 * The four counts above the kitchen grid: To cook, Cooking, Late and Done, each with a two-digit
 * count. Tapping one shows only those tickets; tapping it again shows them all. Late turns red
 * only when something is late.
 */
export function KitchenSummary({
  counts,
  value,
  onChange,
}: {
  counts: Record<KitchenFilter, number>;
  value: KitchenFilter;
  onChange: (next: KitchenFilter) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const alert = STATUS_TONES[theme.scheme].alert;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll}>
      <View style={styles.row}>
        {CHIPS.map((id) => {
          const on = value === id;
          const hot = id === 'late' && counts.late > 0;
          const Icon = ICON[id];
          const ink = hot ? alert.ink : theme.text;
          const label = t(`ownerKitchen.chips.${id}`);
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              aria-pressed={on}
              accessibilityLabel={t('ownerKitchen.chipLabel', { chip: label, count: counts[id] })}
              onPress={() => {
                void hapticSelection();
                onChange(on ? 'all' : id);
              }}
              style={({ pressed }) => [
                styles.chip,
                {
                  borderColor: on ? theme.ink : theme.line,
                  backgroundColor: on ? theme.tint : pressed ? theme.wash : theme.surface,
                },
              ]}
            >
              <Icon size={18} color={ink} />
              <Text style={[styles.label, { color: ink }]}>{label}</Text>
              <Text style={[styles.count, { color: ink }]}>
                {String(counts[id]).padStart(2, '0')}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { flexDirection: 'row', gap: tokens.space[2] },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    height: tokens.owner.controls.height,
    paddingHorizontal: tokens.space[4],
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
  label: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.strong },
  count: {
    fontSize: 17,
    lineHeight: 22,
    fontFamily: fontFamily.strong,
    fontVariant: ['tabular-nums'],
  },
});
