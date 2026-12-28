import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react-native';
import type { ActivityLogEntry } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { agoLabel } from '../../kit';
import { CATEGORY_ICON } from './categoryMeta';

/** One row in the Restaurant Log Book list. */
export function ActivityRow({
  item,
  now,
  currency,
  selected,
  onPress,
}: {
  item: ActivityLogEntry;
  now: number;
  currency: string;
  selected?: boolean;
  onPress: (entry: ActivityLogEntry) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const Icon = CATEGORY_ICON[item.category];
  const when = agoLabel(t, item.occurredAt, now);
  const metaParts: string[] = [item.actor.name ?? t('ownerLog.systemActor')];
  if (item.tableCode) metaParts.push(t('ownerLog.tableShort', { code: item.tableCode }));
  if (item.detail) metaParts.push(item.detail);
  const meta = metaParts.join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={selected !== undefined ? { selected } : undefined}
      accessibilityLabel={[item.title, meta, when].filter(Boolean).join(', ')}
      onPress={() => onPress(item)}
      style={({ pressed }) => [
        styles.row,
        selected && { backgroundColor: theme.tint },
        pressed && { backgroundColor: theme.wash },
      ]}
    >
      <View style={[styles.iconBox, { backgroundColor: selected ? theme.surface : theme.wash }]}>
        <Icon size={16} color={theme.text} strokeWidth={2} />
      </View>
      <View style={styles.body}>
        <Text
          numberOfLines={1}
          style={[styles.title, { color: theme.text, fontFamily: theme.fonts.strong }]}
        >
          {item.title}
        </Text>
        <Text numberOfLines={1} style={[styles.meta, { color: theme.muted }]}>
          {meta}
        </Text>
      </View>
      <View style={styles.right}>
        {item.amountPesewas !== null && item.amountPesewas !== undefined ? (
          <Text
            style={[styles.amount, { color: theme.text, fontFamily: theme.fonts.strong }]}
            numberOfLines={1}
          >
            {formatMoney(pesewas(item.amountPesewas), currency)}
          </Text>
        ) : null}
        <Text style={[styles.when, { color: theme.meta }]} numberOfLines={1}>
          {when}
        </Text>
      </View>
      <ChevronRight size={16} color={theme.meta} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    minHeight: 62,
    paddingHorizontal: tokens.owner.controls.cardPadding,
    paddingVertical: tokens.space[3],
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: tokens.owner.controls.radius,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  body: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontSize: tokens.owner.type.rowLabel.size,
    lineHeight: tokens.owner.type.rowLabel.line,
  },
  meta: {
    fontSize: 13,
    lineHeight: 18,
  },
  right: {
    alignItems: 'flex-end',
    gap: 2,
    flexShrink: 0,
  },
  amount: {
    fontSize: 13,
    lineHeight: 18,
  },
  when: {
    fontSize: 12,
    lineHeight: 16,
  },
});
