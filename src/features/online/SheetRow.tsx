import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { guestFont, useTheme } from '@/ui/theme';

export type SheetRowData = {
  key: string;
  icon: LucideIcon;
  label: string;
  /** Shown on the right, e.g. "20 min" or "English". */
  value?: string;
  /** A count in a small orange circle, e.g. new notifications. */
  badge?: number;
  /** Missing for a row that only tells (pickup time); those have no chevron. */
  onPress?: () => void;
  a11y?: string;
};

/** One row of the side menu's list: icon, label, value on the right, and a chevron if it opens. */
export function SheetRow({ icon: Icon, label, value, badge, onPress, a11y }: SheetRowData) {
  const theme = useTheme();
  const body = (
    <>
      <Icon size={20} color={theme.text} strokeWidth={2} />
      <Text variant="body" numberOfLines={1} style={styles.label}>
        {label}
      </Text>
      {value ? (
        <Text variant="caption" numberOfLines={1} style={[styles.value, { color: theme.muted }]}>
          {value}
        </Text>
      ) : null}
      {badge ? (
        <View style={[styles.badge, { backgroundColor: theme.fill }]}>
          <Text variant="caption" style={[styles.badgeText, { color: theme.onFill }]}>
            {badge}
          </Text>
        </View>
      ) : null}
      {onPress ? <ChevronRight size={16} color={theme.meta} strokeWidth={2} /> : null}
    </>
  );
  const row = [styles.row, { borderColor: theme.line }];
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      onPress={onPress}
      style={({ pressed }) => [row, pressed && { backgroundColor: theme.wash }]}
    >
      {body}
    </Pressable>
  ) : (
    <View style={row} accessible accessibilityLabel={value ? `${label}, ${value}` : label}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3] + 2,
    minHeight: 52,
    paddingHorizontal: tokens.space[1],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label: { flex: 1, fontFamily: guestFont.strong },
  value: { flexShrink: 1, maxWidth: '50%', textAlign: 'right' },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: tokens.space[1],
    borderRadius: tokens.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 12, lineHeight: 14, fontFamily: guestFont.strong },
});
