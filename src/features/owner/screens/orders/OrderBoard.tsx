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
import { useTheme } from '@/ui/theme';
import { BOARD_COLUMNS, boardColumns, type BoardColumn } from '../../desk/orderBoard';

export const COLUMN_TONE: Record<BoardColumn, StatusTone> = {
  new: 'order',
  cooking: 'info',
  ready: 'success',
};

/**
 * The counter's live board: New, In the kitchen, and Ready side by side on wide screens.
 * Each stage header sits cleanly OUTSIDE above its ticket lane in its own soft tinted card
 * (warm orange, cool blue, fresh green), and any overflow shows an explicit "+N more" footer
 * card so live tickets are never silently hidden.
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
  const limit = side ? 5 : 3;

  return (
    <View style={side ? styles.row : styles.stack}>
      {BOARD_COLUMNS.map((id) => {
        const tone = STATUS_TONES[theme.scheme][COLUMN_TONE[id]];
        const stage = t(`ownerOrders.tabs.${id}`);
        const list = cols[id];
        const hiddenCount = Math.max(0, list.length - limit);
        const label = t('ownerOrders.columnLabel', { stage, count: list.length });
        const openStage = () => router.push(`/owner/orders/stage/${id}`);

        return (
          <View key={id} style={[styles.colWrap, side && styles.colSide]}>
            {/* Stage title sits OUTSIDE the ticket lane as its own coloured card. */}
            <PressableScale
              accessibilityRole="link"
              accessibilityLabel={label}
              accessibilityHint={t('ownerOrders.seeStage')}
              onPress={openStage}
              scale={0.99}
              style={[styles.headCard, { backgroundColor: tone.bg, borderColor: tone.line }]}
            >
              <Text
                accessibilityRole="header"
                style={[styles.title, { color: tone.ink, fontFamily: theme.fonts.strong }]}
                numberOfLines={1}
              >
                {stage}
              </Text>
              <View style={[styles.count, { backgroundColor: theme.surface }]}>
                <Text
                  style={[styles.countText, { color: tone.ink, fontFamily: theme.fonts.strong }]}
                >
                  {list.length}
                </Text>
              </View>
              <View style={styles.spacer} />
              <ChevronRight size={18} color={tone.ink} strokeWidth={2.2} />
            </PressableScale>

            {/* Separate ticket lane card below the stage header card. */}
            <View
              style={[
                styles.lane,
                side && styles.laneSide,
                { backgroundColor: theme.wash, borderColor: theme.line },
              ]}
            >
              {list.length === 0 ? (
                <View style={styles.empty}>
                  <Text style={[styles.emptyText, { color: theme.meta }]}>
                    {t(`ownerOrders.empty.${id}`)}
                  </Text>
                </View>
              ) : (
                <>
                  {list.slice(0, limit).map((order) => (
                    <Animated.View
                      key={order.id}
                      entering={FadeIn.duration(tokens.motion.enter)}
                      exiting={FadeOut.duration(tokens.motion.exit)}
                      layout={LinearTransition.duration(tokens.motion.enter)}
                    >
                      {renderCard(order)}
                    </Animated.View>
                  ))}
                  {hiddenCount > 0 ? (
                    <PressableScale
                      accessibilityRole="link"
                      accessibilityLabel={t('ownerOrders.moreInStage', {
                        count: hiddenCount,
                        stage,
                      })}
                      onPress={openStage}
                      style={({ pressed }) => [
                        styles.moreCard,
                        {
                          backgroundColor: pressed ? theme.wash : theme.surface,
                          borderColor: theme.line,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.moreText,
                          { color: theme.text, fontFamily: theme.fonts.strong },
                        ]}
                      >
                        {t('ownerOrders.moreInStage', { count: hiddenCount, stage })}
                      </Text>
                      <ChevronRight size={16} color={theme.muted} strokeWidth={2} />
                    </PressableScale>
                  ) : null}
                </>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', gap: tokens.space[4] },
  stack: { gap: tokens.space[5] },
  colWrap: { gap: 10 },
  colSide: { flex: 1, minWidth: 0 },
  headCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 12,
    borderCurve: 'continuous',
  },
  title: { fontSize: 15, lineHeight: 20 },
  count: {
    minWidth: 26,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    alignItems: 'center',
  },
  countText: {
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  spacer: { flex: 1 },
  lane: {
    gap: tokens.space[3],
    padding: tokens.space[3],
    borderWidth: 1,
    borderRadius: 14,
    borderCurve: 'continuous',
  },
  laneSide: { flex: 1, minHeight: 520 },
  empty: { paddingVertical: tokens.space[10], alignItems: 'center' },
  emptyText: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  moreCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
  },
  moreText: { fontSize: 13, lineHeight: 18 },
});
