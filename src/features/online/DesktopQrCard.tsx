import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { env } from '@/lib/env';
import { qrModules } from '@/lib/qrSvg';
import { QR_INK, QR_PAPER } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { guestFont, useTheme } from '@/ui/theme';

// Only show beside the 560 px centered column when there is comfortable room (240 px+ per side).
const QR_RAIL_MIN_WIDTH = 1040;
const QR_SIZE = 128;

/**
 * Floating "Scan to open on phone" QR card on desktop browsers beside the mobile-first menu.
 * Hidden on phones and narrow windows so it never overlaps the menu column.
 */
export function DesktopQrCard({ slug }: { slug: string }) {
  const { width } = useWindowDimensions();
  const { t } = useTranslation();
  const theme = useTheme();
  if (width < QR_RAIL_MIN_WIDTH) return null;

  const origin = globalThis.location?.origin;
  const base =
    typeof origin === 'string' && origin.startsWith('http') ? origin : env.EXPO_PUBLIC_SITE_URL;
  const url = `${base.replace(/\/$/, '')}/${slug}`;
  const drawn = qrModules(url, QR_SIZE);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.line,
        },
      ]}
    >
      <View style={styles.qrBox}>
        <Svg width={QR_SIZE} height={QR_SIZE} viewBox={`0 0 ${drawn.size} ${drawn.size}`}>
          <Rect width={drawn.size} height={drawn.size} fill={QR_PAPER} />
          <Path d={drawn.path} fill={QR_INK} />
        </Svg>
      </View>
      <Text variant="caption" style={[styles.title, { color: theme.text }]}>
        {t('online.scanPhone')}
      </Text>
      <Text variant="caption" numberOfLines={1} style={[styles.url, { color: theme.muted }]}>
        {url.replace(/^https?:\/\//, '')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    top: 84,
    right: tokens.space[6],
    width: 176,
    padding: tokens.space[3] + 2,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: tokens.space[2],
    boxShadow: '0 8px 24px rgba(17, 17, 17, 0.08)',
  },
  qrBox: {
    padding: tokens.space[2],
    borderRadius: tokens.radius.md,
    backgroundColor: QR_PAPER,
  },
  title: {
    fontFamily: guestFont.strong,
    textAlign: 'center',
    fontSize: 12.5,
    lineHeight: 16,
  },
  url: {
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'center',
  },
});
