import { StyleSheet, View } from 'react-native';
import { Button } from '@/ui/Button';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Smartphone } from 'lucide-react-native';
import { useOwnerSession } from '@/features/session';
import { env } from '@/lib/env';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { canOpen } from '../../chrome/nav';
import { cardStyle } from '../../kit';
import { QrImage } from '../tables/QrImage';

const QR = 132;

/**
 * A computer has no camera to scan with, so instead of a dead viewfinder: a code that opens this
 * scanner on a phone, and the way to pair a scanner phone for the counter.
 */
export function ScanOnPhone() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const canPair = canOpen(role, '/owner/devices');
  return (
    <View style={[cardStyle(theme), styles.card]}>
      <View style={[styles.qr, { borderColor: theme.line }]}>
        <QrImage url={`${env.EXPO_PUBLIC_SITE_URL}/owner/scan`} size={QR} />
      </View>
      <View style={styles.copy}>
        <View style={styles.title}>
          <Smartphone size={22} color={theme.text} />
          <Text variant="body-strong" style={styles.heading}>
            {t('ownerScan.phoneTitle')}
          </Text>
        </View>
        <Text variant="caption" style={{ color: theme.muted }}>
          {t('ownerScan.phoneBody')}
        </Text>
        {canPair ? (
          /* Canvas: a white pill, not a link. */
          <Button
            label={t('ownerScan.pair')}
            tone="secondary"
            onPress={() => router.push('/owner/devices')}
            style={styles.pair}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: tokens.space[5],
    padding: tokens.space[4],
  },
  qr: {
    padding: tokens.space[2],
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.radius.md,
  },
  copy: { flexGrow: 1, flexBasis: 280, gap: tokens.space[2] },
  title: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  heading: { fontSize: 17, lineHeight: 22 },
  pair: { alignSelf: 'flex-start', minHeight: 40, marginTop: tokens.space[2] },
});
