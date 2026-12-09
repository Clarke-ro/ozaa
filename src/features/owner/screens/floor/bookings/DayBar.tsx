import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { shiftDay } from '@/lib/reservations';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';

/** "‹ Thu, 11 December 2026 ›" from Clarke's picture: the day whose bookings are listed. */
export function DayBar({ date, onChange }: { date: string; onChange: (date: string) => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  // Noon UTC is the same calendar day in every zone the app serves.
  const label = new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const arrow = (days: number, Icon: typeof ChevronLeft, name: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={() => onChange(shiftDay(date, days))}
      hitSlop={8}
      style={({ pressed }) => [styles.arrow, pressed && { opacity: 0.6 }]}
    >
      <Icon size={20} color={theme.text} strokeWidth={2} />
    </Pressable>
  );
  return (
    <View style={styles.row}>
      {arrow(-1, ChevronLeft, t('ownerBookings.dayBefore'))}
      <Text style={styles.label} accessibilityLiveRegion="polite">
        {label}
      </Text>
      {arrow(1, ChevronRight, t('ownerBookings.dayAfter'))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.strong },
});
