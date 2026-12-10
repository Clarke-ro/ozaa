import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AlarmClock, CheckCheck, ClipboardList, Flame } from 'lucide-react-native';
import { hapticSelection } from '@/lib/haptics';
import { tokens } from '@/theme/tokens';
import { Chip } from '@/ui/Chip';
import type { KitchenFilter } from '../../kitchen/kitchenGrid';

type StageChip = Exclude<KitchenFilter, 'all'>;
const CHIPS: readonly StageChip[] = ['toCook', 'cooking', 'late', 'done'];
const ICON = { toCook: ClipboardList, cooking: Flame, late: AlarmClock, done: CheckCheck } as const;

/**
 * The four counts above the kitchen grid: To cook, Cooking, Late and Done, each with a two-digit
 * count. Tapping one shows only those tickets; tapping it again shows them all. Late turns red
 * only when something is late. Uses the shared `<Chip>` class for consistent controls.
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
  const { t } = useTranslation();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll}>
      <View style={styles.row}>
        {CHIPS.map((id) => {
          const on = value === id;
          const hot = id === 'late' && counts.late > 0;
          const label = t(`ownerKitchen.chips.${id}`);
          return (
            <Chip
              key={id}
              label={label}
              variant="select"
              size="lg"
              selected={on}
              tone={hot ? 'alert' : undefined}
              icon={ICON[id]}
              strongLabel
              count={String(counts[id]).padStart(2, '0')}
              countInline
              accessibilityRole="button"
              aria-pressed={on}
              accessibilityLabel={t('ownerKitchen.chipLabel', { chip: label, count: counts[id] })}
              onPress={() => {
                void hapticSelection();
                onChange(on ? 'all' : id);
              }}
            />
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { flexDirection: 'row', gap: tokens.space[2] },
});
