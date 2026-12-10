import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Order } from '@/lib/api/types';
import type { StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { cardStyle } from '../../kit';
import { ticketTiming } from '../../kitchen/ticketTiming';
import { TicketHead } from './TicketHead';
import { TicketLines } from './TicketLines';
import { TicketProgress } from './TicketProgress';

type Stage = 'toCook' | 'cooking' | 'done';
const STAGE: Partial<Record<Order['status'], Stage>> = {
  accepted: 'toCook',
  preparing: 'cooking',
  ready: 'done',
};
// The same colours as the counter's board: new work orange, cooking blue, finished green.
const STAGE_TONE: Record<Stage, StatusTone> = { toCook: 'order', cooking: 'info', done: 'success' };

/**
 * One kitchen ticket card: a tinted head with who it is for and the order number, the stage and
 * concise placed time, tappable dish lines, the time bar, and one primary move button.
 */
export function KitchenTicket({
  order,
  now,
  action,
  quiet = false,
  busy,
  onAction,
  shared = false,
  struckLineIds,
  onToggleLine,
}: {
  order: Order;
  now: number;
  /** The button's words, or null when this person has no move here. */
  action: string | null;
  /** An outline button (Undo), so it never looks like the next step. */
  quiet?: boolean;
  busy: boolean;
  onAction: () => void;
  /** In a row of several cards: share the row's width (a phone stacks them full width). */
  shared?: boolean;
  struckLineIds?: ReadonlySet<string>;
  onToggleLine?: (lineId: string) => void;
}) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const stage = STAGE[order.status] ?? 'done';
  const timing = ticketTiming(order, now);
  const tone = timing.kind === 'late' ? 'alert' : STAGE_TONE[stage];
  // Kitchen tickets are always from today's service; concise time-only keeps the card calm.
  const placed = new Date(order.createdAt).toLocaleTimeString(i18n.language, {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <View style={[cardStyle(theme), styles.card, shared && styles.shared]}>
      <TicketHead order={order} tone={tone} />
      <View style={styles.meta}>
        <Text style={[styles.stage, { color: theme.text, fontFamily: theme.fonts.strong }]}>
          {t(`ownerKitchen.stage.${stage}`)}
        </Text>
        <Text style={[styles.placed, { color: theme.meta }]}>{placed}</Text>
      </View>
      <View style={styles.body}>
        <TicketLines order={order} struckLineIds={struckLineIds} onToggleLine={onToggleLine} />
      </View>
      <TicketProgress timing={timing} tone={STAGE_TONE[stage]} />
      {action ? (
        <View style={styles.foot}>
          <Button
            label={action}
            tone={quiet ? 'secondary' : 'tinted'}
            tint={STAGE_TONE[stage]}
            loading={busy}
            onPress={onAction}
          />
        </View>
      ) : (
        <View style={styles.end} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // The head runs to the card's edges, so the card clips it to its rounded corners.
  card: { overflow: 'hidden', gap: tokens.space[3] },
  shared: { flex: 1, minWidth: 0 },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
    paddingHorizontal: tokens.space[4],
  },
  stage: { fontSize: 15, lineHeight: 20 },
  placed: { fontSize: 14, lineHeight: 18, fontVariant: ['tabular-nums'] },
  body: { flexGrow: 1 },
  foot: { paddingHorizontal: tokens.space[4], paddingBottom: tokens.space[4] },
  end: { height: tokens.space[1] },
});
