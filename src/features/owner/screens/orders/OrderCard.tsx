import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Order } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { statusKey } from '@/lib/orderTimeline';
import { STATUS_TONES, type StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { cardStyle, StatusPill, ToneTag } from '../../kit';
import { ticketAge } from '../../desk/ops';
import { acceptLeft } from './acceptBy';
import { ChannelTag } from './ChannelTag';
import { OrderNote } from './OrderNote';
import { orderPlace, paymentMethodTag, waitedLabel } from './orderPlace';

// Enough dishes to cook from at a glance; the rest are one tap away on the order's page.
// Phones show two, so each stage fits a couple of tickets on one screen.
const PREVIEW_LINES = 4;
const PREVIEW_LINES_PHONE = 2;

/** The next step's button takes the colour of the stage it moves the ticket out of (canvas). */
const NEXT_TINT: Record<Order['status'], StatusTone> = {
  received: 'order',
  accepted: 'order',
  preparing: 'info',
  ready: 'success',
  served: 'success',
  cancelled: 'alert',
};

/**
 * One order ticket using the Analytics Panel + Top Dishes row rhythm (Clarke, 10 Dec 2026):
 * - Top row: Channel badge with icon on the left; sharply rounded Method (blue) + Paid (green)
 *   badges on the top right with zero checkmarks.
 * - Title block: "{where} #{number}" and a single quiet time/wait/deadline line underneath.
 * - Dish list: clean single-line items with a horizontal rule connecting dish to "×qty".
 * - Footer: "Total" inline on the left of a balanced bold amount, with actions cleanly placed.
 */
export function OrderCard({
  order,
  currency,
  now,
  next,
  busy,
  onNext,
  onOpen,
  onMarkPaid,
  onReject,
  compact,
}: {
  order: Order;
  currency: string;
  now: number;
  /** The label of the next step for this role, or null when there is none. */
  next: string | null;
  busy: boolean;
  onNext: () => void;
  onOpen: () => void;
  /** Set for staff who may mark orders paid; shown on unpaid tickets only. */
  onMarkPaid?: () => void;
  /** Set for staff who may turn a new order away; shown beside Accept. */
  onReject?: () => void;
  /** Phones: 16 px padding, tighter gaps and fewer dish lines than the canvas card. */
  compact?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [hovered, setHovered] = useState(false);
  const live = order.status !== 'served' && order.status !== 'cancelled';
  const age = ticketAge(order.createdAt, now);
  const { where, channel } = orderPlace(order, t);
  const shown = order.lines.slice(0, compact ? PREVIEW_LINES_PHONE : PREVIEW_LINES);
  const hidden = order.lines.length - shown.length;
  // A new ticket gets Accept and Reject. While the kitchen has it, the counter has no step to
  // take, so "Mark paid" goes there instead; later it lives on the order page.
  const inKitchen = order.status === 'accepted' || order.status === 'preparing';
  const canMarkPaid = Boolean(onMarkPaid && order.paymentStatus !== 'paid' && inKitchen);
  const canReject = Boolean(onReject && order.status === 'received');
  const tones = STATUS_TONES[theme.scheme];
  // Amber past 10 minutes, red past 20 (ticketAge); otherwise a quiet grey.
  const ageInk =
    age.tone === 'very_late' ? tones.alert.line : age.tone === 'late' ? tones.bill.line : null;
  // An outside channel's new order counts down to when it would reject it (acceptBy).
  const deadline = acceptLeft(order, now);
  const deadlineInk = deadline?.kind === 'left' ? tones.bill.line : tones.alert.line;
  const methodTag = paymentMethodTag(order, t);
  const singleInlineAction = Boolean(next && !canReject && !canMarkPaid && !inKitchen && !compact);

  return (
    <View style={[cardStyle(theme), styles.card, compact && styles.compact]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          channel
            ? `${t(`ownerOrders.channel.${channel}`)}, ${where}, #${order.number}`
            : `${where}, #${order.number}`
        }
        accessibilityHint={t('ownerOrders.openHint')}
        onPress={onOpen}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={({ pressed }) => [
          styles.top,
          compact && styles.compactTop,
          (pressed || hovered) && { opacity: 0.72 },
        ]}
      >
        <View style={styles.headWrap}>
          {/* Top badge bar: Channel left, Method (blue) + Paid/Unpaid top-right (no checkmarks). */}
          <View style={styles.badgeBar}>
            <View style={styles.channelSlot}>
              <ChannelTag channel={channel} />
            </View>
            <View style={styles.payBadges}>
              {methodTag ? <ToneTag label={methodTag} tone="info" /> : null}
              {order.paymentStatus === 'paid' ? (
                <ToneTag label={t('ownerOrders.paid.paid')} tone="success" />
              ) : order.paymentStatus === 'part_paid' ? (
                <ToneTag label={t('ownerOrders.paid.part_paid')} tone="bill" />
              ) : (
                <StatusPill
                  label={t(`ownerOrders.paid.${order.paymentStatus}`)}
                  tone="neutral"
                  boxed
                  icon={false}
                />
              )}
            </View>
          </View>

          <View style={styles.titleBlock}>
            <Text
              style={[styles.where, compact && styles.whereSm, { fontFamily: theme.fonts.strong }]}
              numberOfLines={1}
            >
              {where} #{order.number}
            </Text>
            {deadline ? (
              <Text
                style={[styles.meta, { color: deadlineInk, fontFamily: theme.fonts.strong }]}
                numberOfLines={1}
              >
                {deadline.kind === 'left'
                  ? t('ownerOrders.accept.left', { count: deadline.minutes })
                  : t(`ownerOrders.accept.${deadline.kind}`)}
              </Text>
            ) : live ? (
              <Text
                accessibilityLabel={t('ownerOrders.waitedLabel', { count: age.minutes })}
                style={[
                  styles.meta,
                  ageInk
                    ? { color: ageInk, fontFamily: theme.fonts.strong }
                    : { color: theme.meta },
                ]}
                numberOfLines={1}
              >
                {waitedLabel(age.minutes, t)}
              </Text>
            ) : (
              <Text style={[styles.meta, { color: theme.meta }]} numberOfLines={1}>
                {t(statusKey(order))}
              </Text>
            )}
          </View>
        </View>

        {/* Clean single-line dish list matching Top Dishes row rhythm: Name —— ×Qty */}
        <View style={styles.lines}>
          {shown.map((line) => {
            const extra = [...(line.modifiers ?? []).map((m) => m.name), line.note]
              .filter(Boolean)
              .join(' · ');
            return (
              <View key={line.id} style={styles.lineGroup}>
                <View style={styles.line}>
                  <Text
                    style={[
                      styles.dish,
                      compact && styles.dishSm,
                      { color: theme.text, fontFamily: theme.fonts.regular },
                    ]}
                    numberOfLines={1}
                  >
                    {line.name}
                  </Text>
                  <View style={[styles.rule, { backgroundColor: theme.line }]} />
                  <Text
                    style={[
                      styles.qty,
                      compact && styles.dishSm,
                      { color: theme.text, fontFamily: theme.fonts.strong },
                    ]}
                  >
                    ×{line.quantity}
                  </Text>
                </View>
                {extra ? (
                  <Text style={[styles.extra, { color: theme.meta }]} numberOfLines={2}>
                    {extra}
                  </Text>
                ) : null}
              </View>
            );
          })}
          {hidden > 0 ? (
            <Text style={[styles.meta, { color: theme.meta }]}>
              {t('ownerOrders.moreDishes', { count: hidden })}
            </Text>
          ) : null}
          <OrderNote note={order.note} compact={compact} lines={3} />
        </View>
      </Pressable>

      {/* Footer: Total inline on left + balanced bold amount; single CTA inline when room allows. */}
      <View style={[styles.footer, { borderTopColor: theme.line }]}>
        <View style={styles.totalRow}>
          <Text style={[styles.totalLabel, { color: theme.meta }]}>
            {t('ownerOrders.detail.total')}
          </Text>
          <Text
            style={[
              styles.totalValue,
              compact && styles.totalValueSm,
              { color: theme.text, fontFamily: theme.fonts.strong },
            ]}
          >
            {formatMoney(pesewas(order.totalPesewas), currency)}
          </Text>
        </View>
        {singleInlineAction && next ? (
          <Button
            label={next}
            tone="tinted"
            tint={NEXT_TINT[order.status]}
            size="md"
            loading={busy}
            onPress={onNext}
          />
        ) : null}
      </View>

      {!singleInlineAction && (next || canMarkPaid || canReject || inKitchen) ? (
        <View style={styles.actions}>
          {inKitchen && !next ? (
            // The counter only watches here; the cooks move it on the kitchen display.
            <Text style={[styles.state, { color: tones.info.ink, fontFamily: theme.fonts.strong }]}>
              {t(`ownerOrders.inKitchen.${order.status}`)}
            </Text>
          ) : null}
          {next ? (
            <Button
              label={next}
              tone="tinted"
              tint={NEXT_TINT[order.status]}
              loading={busy}
              onPress={onNext}
              style={styles.flex}
            />
          ) : null}
          {canReject && onReject ? (
            <Button
              label={t('ownerOrders.reject')}
              tone="secondary"
              labelColor={theme.error}
              onPress={onReject}
            />
          ) : null}
          {canMarkPaid && onMarkPaid ? (
            <Button label={t('ownerOrders.markPaid.open')} tone="secondary" onPress={onMarkPaid} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Analytics Panel card spacing: 20 px padding, generous 16 px rhythm.
  card: { padding: tokens.owner.controls.cardPadding, gap: tokens.space[4] },
  top: { gap: tokens.space[4] },
  compact: { padding: tokens.space[4], gap: tokens.space[3] },
  compactTop: { gap: tokens.space[3] },
  headWrap: { gap: 10 },
  badgeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
  channelSlot: { flexShrink: 1 },
  payBadges: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  titleBlock: { gap: 2 },
  where: { fontSize: 18, lineHeight: 24 },
  whereSm: { fontSize: 16, lineHeight: 22 },
  meta: { fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
  lines: { gap: 10 },
  lineGroup: { gap: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  dish: { fontSize: 15, lineHeight: 22, flexShrink: 1 },
  dishSm: { fontSize: 14, lineHeight: 20 },
  rule: { flex: 1, height: 1, minWidth: 12 },
  qty: { fontSize: 15, lineHeight: 22, fontVariant: ['tabular-nums'] },
  extra: { fontSize: 12, lineHeight: 16 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[3],
    paddingTop: 14,
    borderTopWidth: 1,
  },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: tokens.space[2] },
  totalLabel: { fontSize: 13, lineHeight: 18 },
  totalValue: { fontSize: 17, lineHeight: 22, fontVariant: ['tabular-nums'] },
  totalValueSm: { fontSize: 16, lineHeight: 20 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  flex: { flex: 1, minWidth: 0 },
  state: { flex: 1, fontSize: 14, lineHeight: 20 },
});
