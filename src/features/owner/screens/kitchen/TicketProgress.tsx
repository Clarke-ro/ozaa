import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Clock } from 'lucide-react-native';
import { STATUS_TONES, type StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { KITCHEN_TARGET_MIN, type TicketTiming } from '../../kitchen/ticketTiming';

/**
 * The time bar on a kitchen ticket: minutes used against the target. Late is the one strong
 * colour on the screen (red words and a full red bar), so it stands out from across the kitchen.
 * The words always say it too, so it never rests on colour alone.
 */
export function TicketProgress({ timing, tone }: { timing: TicketTiming; tone: StatusTone }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const tones = STATUS_TONES[theme.scheme];

  const view = (() => {
    switch (timing.kind) {
      case 'on_time':
        return {
          words: t('ownerKitchen.timing.minutes', { count: timing.minutes }),
          color: theme.muted,
          bar: tones[tone].line,
          share: timing.share,
        };
      case 'late':
        return {
          words: t('ownerKitchen.timing.late', { count: timing.lateBy }),
          color: tones.alert.ink,
          bar: tones.alert.line,
          share: 1,
        };
      case 'done_on_time':
        return {
          words: timing.earlyBy
            ? t('ownerKitchen.timing.doneEarly', { minutes: timing.minutes, early: timing.earlyBy })
            : t('ownerKitchen.timing.doneOnTime', { minutes: timing.minutes }),
          color: tones.success.ink,
          bar: tones.success.line,
          share: 1,
        };
      case 'done_late':
        return {
          words: t('ownerKitchen.timing.doneLate', {
            minutes: timing.minutes,
            late: timing.lateBy,
          }),
          color: tones.bill.ink,
          bar: tones.bill.line,
          share: 1,
        };
    }
  })();

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={[styles.words, { color: view.color }]} numberOfLines={1}>
          {view.words}
        </Text>
        <View
          style={styles.target}
          accessibilityLabel={t('ownerKitchen.timing.targetLabel', { count: KITCHEN_TARGET_MIN })}
        >
          <Clock size={14} color={theme.meta} />
          <Text style={[styles.targetText, { color: theme.meta }]}>
            {t('ownerKitchen.timing.minutes', { count: KITCHEN_TARGET_MIN })}
          </Text>
        </View>
      </View>
      <View style={[styles.track, { backgroundColor: theme.wash }]}>
        <View
          style={[
            styles.fill,
            { backgroundColor: view.bar, width: `${Math.round(view.share * 100)}%` },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6, paddingHorizontal: tokens.space[4] },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  words: { flex: 1, minWidth: 0, fontSize: 15, lineHeight: 20, fontFamily: fontFamily.strong },
  target: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  targetText: { fontSize: 14, lineHeight: 18, fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: tokens.radius.full, overflow: 'hidden' },
  fill: { height: 6, borderRadius: tokens.radius.full },
});
