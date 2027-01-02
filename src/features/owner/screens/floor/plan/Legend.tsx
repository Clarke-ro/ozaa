import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Bell } from 'lucide-react-native';
import { RESERVATIONS_ENABLED } from '@/lib/features';
import { PLAN_TONES, STATUS_TONES, type PlanTone } from '@/theme/palette';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

const LOOKS: readonly PlanTone[] = RESERVATIONS_ENABLED
  ? ['available', 'reserved', 'onDine']
  : ['available', 'onDine'];

/**
 * The picture's legend (a dot and a word per colour), plus what the bell badge means. Phones
 * (Clarke, 9 Dec 2026): all items on one line, in smaller words.
 */
export function Legend({ compact = false }: { compact?: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const alert = STATUS_TONES[theme.scheme].alert;
  return (
    <View style={[styles.row, compact && styles.oneLine]}>
      {LOOKS.map((look) => (
        <View key={look} style={styles.item}>
          <View style={[styles.dot, { backgroundColor: PLAN_TONES[theme.scheme][look].chair }]} />
          <Text variant={compact ? 'caption' : 'body'} style={{ color: theme.muted }}>
            {t(`ownerFloor.plan.look.${look}`)}
          </Text>
        </View>
      ))}
      <View style={styles.item}>
        <Bell size={compact ? 12 : 14} color={alert.line} strokeWidth={2.25} />
        <Text variant={compact ? 'caption' : 'body'} style={{ color: theme.muted }}>
          {t('ownerFloor.plan.needsYou')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 6 },
  oneLine: { flexWrap: 'nowrap', columnGap: 12, justifyContent: 'space-between' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
