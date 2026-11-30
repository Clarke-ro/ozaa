import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Clock } from 'lucide-react-native';
import type { VenuePublic } from '@/lib/api/types';
import { hoursBox } from '@/lib/time';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

/** A thin grey strip under the top bar, only while the venue is closed: when it opens again. */
export function ClosedStrip({ venue }: { venue: VenuePublic }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const hours = hoursBox(venue.hours, new Date());
  if (hours.open) return null;
  return (
    <View style={[styles.strip, { backgroundColor: theme.wash }]} accessibilityRole="alert">
      <Clock size={16} color={theme.text} strokeWidth={2} />
      <Text variant="caption" style={styles.text}>
        {hours.detail ? t('online.closedUntil', { detail: hours.detail }) : t('online.closedNow')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[2],
    marginHorizontal: tokens.grid.mobile.margin,
    marginTop: tokens.space[3],
    paddingVertical: tokens.space[2] + 2,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.md,
  },
  text: { flexShrink: 1, textAlign: 'center' },
});
