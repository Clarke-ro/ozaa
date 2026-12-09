import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Users } from 'lucide-react-native';
import type { FloorTable } from '@/lib/api/types';
import { PLAN_TONES, STATUS_TONES, type StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { cardStyle } from '../../kit';
import { STATUS_LABEL } from './floorLook';
import type { NeedsYou, RoomLook } from './plan/roomLook';

export type QuickAction = { label: string; busy: boolean; onPress: () => void; tint: StatusTone };

const NEED_TONE: Record<NeedsYou, StatusTone> = { calling: 'alert', bill: 'bill' };

/**
 * One table in the list beside the plan, as in Clarke's picture: a square in the table's plan
 * colour ("On Dine", "Free", or the booking time), the table's name and how many are there, and
 * its status with a dot on the right. A call or a bill adds its one action as a tinted button.
 */
export function SeatingCard({
  table,
  name,
  look,
  need,
  people,
  detail,
  selected,
  onPress,
  quick,
}: {
  table: FloorTable;
  name: string;
  look: RoomLook;
  need: NeedsYou | null;
  people: number;
  /** A short grey line: the kitchen stage, what the guest asked for, minutes waited. */
  detail: string | null;
  selected: boolean;
  onPress: () => void;
  quick?: QuickAction;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const tone = PLAN_TONES[theme.scheme][look];
  const status = t(STATUS_LABEL[table.status]);
  const dot = need ? STATUS_TONES[theme.scheme][NEED_TONE[need]].line : tone.chair;
  const block =
    look === 'reserved' && table.nextBooking
      ? timeOf(table.nextBooking.startsAt)
      : t(`ownerFloor.plan.block.${look}`);

  return (
    <View style={[cardStyle(theme), styles.card, selected && { borderColor: theme.text }]}>
      <Pressable
        accessibilityRole="button"
        aria-selected={selected}
        // Name and status first, so "Table 3, Waiting for the bill" reads the same as before.
        accessibilityLabel={[name, status, t('ownerFloor.plan.people', { count: people })].join(
          ', ',
        )}
        onPress={onPress}
        style={({ pressed, hovered }) => [styles.body, (pressed || hovered) && { opacity: 0.7 }]}
      >
        <View style={[styles.block, { backgroundColor: tone.fill }]}>
          <Text style={[styles.blockText, { color: tone.ink }]}>{block}</Text>
        </View>
        <View style={styles.middle}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <View style={styles.meta}>
            <Users size={14} color={theme.muted} strokeWidth={2} />
            <Text variant="caption" style={{ color: theme.muted }}>
              {people}
            </Text>
            {detail ? (
              <Text
                variant="caption"
                style={[styles.flex, { color: theme.meta }]}
                numberOfLines={1}
              >
                · {detail}
              </Text>
            ) : null}
          </View>
        </View>
        <View style={styles.status}>
          <View style={[styles.dot, { backgroundColor: dot }]} />
          <Text variant="caption" style={{ color: theme.text }} numberOfLines={1}>
            {need ? t(`ownerFloor.plan.need.${need}`) : t(`ownerFloor.plan.look.${look}`)}
          </Text>
        </View>
      </Pressable>
      {quick ? (
        <Button
          label={quick.label}
          tone="tinted"
          tint={quick.tint}
          loading={quick.busy}
          onPress={quick.onPress}
          style={styles.quick}
        />
      ) : null}
    </View>
  );
}

/** "7:30 PM" in the phone's own clock style. */
function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

const styles = StyleSheet.create({
  card: { padding: 12, gap: 10 },
  body: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  block: {
    width: 56,
    height: 56,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  blockText: { fontSize: 13, lineHeight: 17, fontFamily: fontFamily.strong, textAlign: 'center' },
  middle: { flex: 1, minWidth: 0, gap: 4 },
  name: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.strong },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flex: { flexShrink: 1 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: 110 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  quick: { minHeight: 40 },
});
