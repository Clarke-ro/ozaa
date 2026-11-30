import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Clock } from 'lucide-react-native';
import type { VenuePublic } from '@/lib/api/types';
import { hoursBox } from '@/lib/time';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { guestFont, useTheme } from '@/ui/theme';
import { PANEL_MAX } from '@/features/menu';

/**
 * A white strip on the grey page under the top bar, only while the venue is closed: when it opens
 * again, and that the menu can still be read (design canvas, 30 Nov 2026).
 */
export function ClosedStrip({ venue, gutter }: { venue: VenuePublic; gutter: number }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const hours = hoursBox(venue.hours, new Date());
  if (hours.open) return null;
  return (
    <View style={{ paddingHorizontal: gutter || tokens.space[3], paddingTop: tokens.space[3] }}>
      <View style={[styles.strip, { backgroundColor: theme.white }]} accessibilityRole="alert">
        <Clock size={18} color={theme.text} strokeWidth={2} />
        <Text variant="caption" style={styles.text}>
          {hours.detail ? t('online.closedUntil', { detail: hours.detail }) : t('online.closedNow')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    width: '100%',
    maxWidth: PANEL_MAX,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[2] + 2,
    paddingVertical: tokens.space[3],
    paddingHorizontal: tokens.space[4],
    borderRadius: tokens.radius.md,
  },
  text: { flexShrink: 1, textAlign: 'center', fontFamily: guestFont.strong },
});
