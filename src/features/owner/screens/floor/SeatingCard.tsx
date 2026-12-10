import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Users } from 'lucide-react-native';
import type { FloorTable } from '@/lib/api/types';
import { PLAN_TONES, type StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { cardStyle, ToneTag } from '../../kit';
import { STATUS_LABEL } from './floorLook';
import type { NeedsYou, RoomLook } from './plan/roomLook';

export type QuickAction = { label: string; busy: boolean; onPress: () => void; tint: StatusTone };

const NEED_TONE: Record<NeedsYou, StatusTone> = { calling: 'alert', bill: 'bill' };

/**
 * One table in the list beside the plan: a square in the table's plan colour ("On Dine", "Free",
 * or the booking time), the table's name, clean stacked guest count + live stage (no middot
 * clustering), and a sharp 6 px urgent tag when the table is calling or waiting for its bill.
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
          <Text style={[styles.blockText, { color: tone.ink, fontFamily: theme.fonts.strong }]}>
            {block}
          </Text>
        </View>
        <View style={styles.middle}>
          <View style={styles.topRow}>
            <Text style={[styles.name, { fontFamily: theme.fonts.strong }]} numberOfLines={1}>
              {name}
            </Text>
            {need ? (
              <ToneTag label={t(`ownerFloor.plan.need.${need}`)} tone={NEED_TONE[need]} />
            ) : (
              <View style={styles.status}>
                <View style={[styles.dot, { backgroundColor: tone.chair }]} />
                <Text variant="caption" style={{ color: theme.muted }} numberOfLines={1}>
                  {t(`ownerFloor.plan.look.${look}`)}
                </Text>
              </View>
            )}
          </View>
          <View style={styles.meta}>
            <Users size={13} color={theme.muted} strokeWidth={2} />
            <Text variant="caption" style={[styles.count, { color: theme.muted }]}>
              {people}
            </Text>
          </View>
          {detail ? (
            <Text variant="caption" style={{ color: theme.meta }} numberOfLines={1}>
              {detail}
            </Text>
          ) : null}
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
  blockText: { fontSize: 13, lineHeight: 17, textAlign: 'center' },
  middle: { flex: 1, minWidth: 0, gap: 3 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: { fontSize: 15, lineHeight: 20, flexShrink: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  count: { fontVariant: ['tabular-nums'] },
  status: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 0 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  quick: { minHeight: 40 },
});
