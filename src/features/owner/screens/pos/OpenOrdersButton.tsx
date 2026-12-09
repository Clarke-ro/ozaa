import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ClipboardList } from 'lucide-react-native';
import { api } from '@/lib/api';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { useOwnerPollMs } from '../../data/liveState';

/**
 * Open orders on the register (Clarke, 9 Dec 2026): one button in the header, like a
 * notification, with how many orders are still open. It opens Orders, where staff work them.
 * It reads the kitchen display's list (same query key), so the two share one request.
 */
export function OpenOrdersButton({ venueId }: { venueId: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const pollMs = useOwnerPollMs();
  const orders = useQuery({
    queryKey: [...ownerKeys.orders(venueId), 'kitchen'],
    queryFn: () => api.ownerListOrders(venueId, { live: true }),
    enabled: Boolean(venueId),
    refetchInterval: pollMs,
  });
  const count = orders.data?.items.length ?? 0;
  return (
    <PressableScale
      accessibilityRole="link"
      accessibilityLabel={t('ownerPos.openOrdersLabel', { count })}
      onPress={() => router.push('/owner/orders')}
      style={({ pressed }) => [
        styles.button,
        { borderColor: theme.line, backgroundColor: pressed ? theme.wash : theme.surface },
      ]}
    >
      <ClipboardList size={16} color={theme.text} />
      <Text variant="caption" style={styles.label}>
        {t('ownerPos.openOrdersTitle')}
      </Text>
      {count > 0 ? (
        // The same orange count as the sidebar's Orders badge: something is waiting.
        <View style={[styles.count, { backgroundColor: theme.fill }]}>
          <Text style={[styles.countText, { color: theme.onFill }]}>{count}</Text>
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[1] + 2,
    height: 40,
    paddingHorizontal: tokens.space[3],
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
  label: { fontWeight: '600' },
  count: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: 12, lineHeight: 14, fontWeight: '700' },
});
