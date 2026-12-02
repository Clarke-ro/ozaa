import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react-native';
import type { Order } from '@/lib/api/types';
import { STATUS_TONES, type StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { BOARD_COLUMNS, boardColumns, type BoardColumn } from '../../desk/orderBoard';

export const COLUMN_TONE: Record<BoardColumn, StatusTone> = {
  new: 'order',
  cooking: 'info',
  ready: 'success',
};

/**
 * The counter's board: New, In the kitchen and Ready, each a tall panel with its own header and
 * its tickets inside (Clarke, 1 Dec 2026), side by side on wide screens and one under the other on
 * phones. Each header is a light tint of its stage colour with dark text (Clarke, 2 Dec 2026). Each stage shows its oldest few tickets (2 on a phone, 3 wide) so the whole kitchen
 * fits on one screen. Its header, with the count and an arrow, opens every ticket in that stage.
 */
export function OrderBoard({
  orders,
  side,
  renderCard,
}: {
  orders: readonly Order[];
  /** True when there is room for the three columns side by side. */
  side: boolean;
  renderCard: (order: Order) => ReactNode;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const cols = boardColumns(orders);
  const limit = side ? 3 : 2;
  return (
    <View style={side ? styles.row : styles.stack}>
      {BOARD_COLUMNS.map((id) => {
        const tone = STATUS_TONES[theme.scheme][COLUMN_TONE[id]];
        const stage = t(`ownerOrders.tabs.${id}`);
        const list = cols[id];
        const label = t('ownerOrders.columnLabel', { stage, count: list.length });
        return (
          <View
            key={id}
            style={[
              styles.column,
              side && styles.columnSide,
              { backgroundColor: theme.wash, borderColor: theme.line },
            ]}
          >
            <PressableScale
              accessibilityRole="link"
              accessibilityLabel={label}
              accessibilityHint={t('ownerOrders.seeStage')}
              onPress={() => router.push(`/owner/orders/stage/${id}`)}
              scale={0.98}
              style={[styles.head, { backgroundColor: tone.bg }]}
            >
              {/* The stage is named in words, so the colour is never the only clue. */}
              <Text accessibilityRole="header" style={[styles.title, { color: tone.ink }]}>
                {stage}
              </Text>
              <View style={[styles.count, { backgroundColor: theme.surface }]}>
                <Text style={[styles.countText, { color: tone.ink }]}>{list.length}</Text>
              </View>
              <View style={styles.spacer} />
              <ChevronRight size={20} color={tone.ink} />
            </PressableScale>
            {list.length === 0 ? (
              <View style={styles.empty}>
                <Text style={[styles.emptyText, { color: theme.meta }]}>
                  {t(`ownerOrders.empty.${id}`)}
                </Text>
              </View>
            ) : (
              // A ticket that moves stage fades out of one column and into the next, and the
              // cards around it slide to close or open the gap instead of jumping (apple-motion §7).
              // Reanimated skips all three when Reduce Motion is on.
              list.slice(0, limit).map((order) => (
                <Animated.View
                  key={order.id}
                  entering={FadeIn.duration(tokens.motion.enter)}
                  exiting={FadeOut.duration(tokens.motion.exit)}
                  layout={LinearTransition.duration(tokens.motion.enter)}
                >
                  {renderCard(order)}
                </Animated.View>
              ))
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', gap: tokens.space[4] },
  stack: { gap: tokens.space[4] },
  // One panel per stage, a light grey lane with the white tickets inside.
  column: {
    gap: tokens.space[3],
    padding: tokens.space[3],
    borderWidth: 1,
    borderRadius: tokens.owner.controls.cardRadius,
    borderCurve: 'continuous',
  },
  // Side by side the three panels share the width and stay tall, so the board reads as three lanes.
  columnSide: { flex: 1, minWidth: 0, minHeight: 560 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    minHeight: tokens.touchTarget,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.md,
    borderCurve: 'continuous',
  },
  title: { fontSize: 16, lineHeight: 22, fontFamily: fontFamily.strong },
  count: {
    minWidth: 26,
    paddingHorizontal: 8,
    borderRadius: tokens.radius.full,
    alignItems: 'center',
  },
  countText: {
    fontSize: 13,
    lineHeight: 22,
    fontFamily: fontFamily.strong,
    fontVariant: ['tabular-nums'],
  },
  spacer: { flex: 1 },
  empty: { paddingVertical: tokens.space[10], alignItems: 'center' },
  emptyText: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
});
