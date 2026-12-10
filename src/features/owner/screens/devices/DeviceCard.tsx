import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Smartphone, Tablet } from 'lucide-react-native';
import type { ScannerDevice } from '@/lib/api/types';
import { timeAgo } from '@/lib/time';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { StatusPill, useRowCard } from '../../kit';
import { useOwnerLayout } from '../../chrome/layout';

/**
 * One paired phone or tablet as a row: icon, name with a Scan-only badge, platform underneath,
 * last-used time on the right, and a red-edged Remove button.
 */
export function DeviceCard({
  device,
  now,
  onRemove,
}: {
  device: ScannerDevice;
  now: number;
  onRemove: () => void;
}) {
  const theme = useTheme();
  const card = useRowCard();
  const { t } = useTranslation();
  const tablet = /ipad|tab/i.test(`${device.name} ${device.platform ?? ''}`);
  const Icon = tablet ? Tablet : Smartphone;
  const { wide } = useOwnerLayout();
  const used = (
    <Text style={[styles.used, { color: theme.meta }]} numberOfLines={1}>
      {t('ownerDevices.used', { when: timeAgo(device.lastSeen, now, t) })}
    </Text>
  );
  return (
    <View style={[card, styles.row, !wide && styles.rowPhone]}>
      <Icon size={22} color={theme.text} />
      <View style={styles.words}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {device.name}
          </Text>
          <StatusPill label={t('ownerDevices.scanOnly')} tone="neutral" boxed />
        </View>
        {device.platform ? (
          <Text style={[styles.sub, { color: theme.meta }]} numberOfLines={1}>
            {device.platform}
          </Text>
        ) : null}
        {wide ? null : used}
      </View>
      {wide ? used : null}
      <Button
        label={t('ownerDevices.remove')}
        tone="secondary"
        size="md"
        labelColor={theme.error}
        onPress={onRemove}
        style={[styles.remove, { borderColor: theme.errorTint }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[4],
    minHeight: 76,
    paddingVertical: tokens.space[4],
    paddingHorizontal: tokens.owner.controls.cardPadding,
  },
  rowPhone: { minHeight: 0, paddingHorizontal: tokens.space[4], gap: tokens.space[3] },
  words: { flex: 1, minWidth: 0, gap: 3 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[2] },
  name: { fontSize: 16, lineHeight: 22, fontFamily: fontFamily.strong, flexShrink: 1 },
  sub: { fontSize: 13.5, lineHeight: 18 },
  used: { fontSize: 13.5, lineHeight: 18, textAlign: 'right', flexShrink: 0 },
  remove: { minHeight: 40 },
});
