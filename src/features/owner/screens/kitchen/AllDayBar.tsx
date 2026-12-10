import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { cardStyle } from '../../kit';
import type { TallyItem } from '../../kitchen/allDayTally';

/**
 * Compact KDS all-day tally bar showing the total portions still to fire across active tickets.
 * Updates live as cooks strike off individual dish lines or mark orders ready.
 */
export function AllDayBar({ items }: { items: readonly TallyItem[] }) {
  const theme = useTheme();
  const { t } = useTranslation();
  if (items.length === 0) return null;

  return (
    <View style={[cardStyle(theme), styles.bar]}>
      <Text
        variant="caption"
        style={[styles.label, { color: theme.meta, fontFamily: theme.fonts.strong }]}
      >
        {t('ownerKitchen.toFire')}
      </Text>
      <View style={styles.tags}>
        {items.map((item) => (
          <View key={item.name} style={[styles.tag, { backgroundColor: theme.wash }]}>
            <Text style={[styles.qty, { color: theme.badgeInk, fontFamily: theme.fonts.strong }]}>
              {item.quantity}×
            </Text>
            <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
              {item.name}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingHorizontal: tokens.space[4],
    paddingVertical: tokens.space[3],
  },
  label: { fontSize: 12, lineHeight: 16, marginRight: 4 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, flex: 1 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  qty: { fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
  name: { fontSize: 12, lineHeight: 16 },
});
