import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Bell } from 'lucide-react-native';
import { PLAN_TONES, STATUS_TONES, type PlanTone } from '@/theme/palette';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

const LOOKS: readonly PlanTone[] = ['available', 'reserved', 'onDine'];

/** The picture's legend (a dot and a word per colour), plus what the bell badge means. */
export function Legend() {
  const theme = useTheme();
  const { t } = useTranslation();
  const alert = STATUS_TONES[theme.scheme].alert;
  return (
    <View style={styles.row}>
      {LOOKS.map((look) => (
        <View key={look} style={styles.item}>
          <View style={[styles.dot, { backgroundColor: PLAN_TONES[theme.scheme][look].chair }]} />
          <Text variant="body" style={{ color: theme.muted }}>
            {t(`ownerFloor.plan.look.${look}`)}
          </Text>
        </View>
      ))}
      <View style={styles.item}>
        <Bell size={14} color={alert.line} strokeWidth={2.25} />
        <Text variant="body" style={{ color: theme.muted }}>
          {t('ownerFloor.plan.needsYou')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
