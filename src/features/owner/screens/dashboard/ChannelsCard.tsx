import { Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Bike, ChevronRight, Globe, QrCode, Store, type LucideIcon } from 'lucide-react-native';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { canOpen } from '../../chrome/nav';
import { ownerKeys } from '../../data/keys';
import { ListCard, StatusPill, ToneTag } from '../../kit';
import { Band } from './Band';
import { buildChannelRows, type ChannelRowId } from './channelRows';
import { SectionHead } from './SectionHead';

const CHANNEL_ICONS: Record<ChannelRowId, LucideIcon> = {
  table: QrCode,
  counter: Store,
  online: Globe,
  chowdeck: Bike,
};

/**
 * Clean hairline-grouped card showing every order channel (Table QR, Counter POS, Online menu,
 * Chowdeck) with a crisp icon tile and its live status tag. Tapping opens that channel's screen.
 */
export function ChannelsCard({ venueId }: { venueId: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const canManage = canOpen(role, '/owner/integrations');

  const channels = useQuery({
    queryKey: ownerKeys.channels(venueId),
    queryFn: () => api.ownerListChannels(venueId),
    enabled: Boolean(venueId) && canManage,
  });

  if (!canManage) return null;

  const rows = buildChannelRows(channels.data?.channels ?? []);

  return (
    <Band>
      <SectionHead
        title={t('ownerDash.channels.title')}
        action={t('ownerDash.channels.manage')}
        onAction={() => router.push('/owner/integrations' as Href)}
      />
      <ListCard>
        {rows.map((row) => {
          const Icon = CHANNEL_ICONS[row.id];
          const name = t(`ownerDash.channels.names.${row.id}`);
          const statusLabel = t(`ownerDash.channels.status.${row.status}`);
          const mayOpen = canOpen(role, row.href);
          return (
            <Pressable
              key={row.id}
              accessibilityRole={mayOpen ? 'button' : undefined}
              accessibilityLabel={`${name}, ${statusLabel}`}
              disabled={!mayOpen}
              onPress={() => router.push(row.href as Href)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.wash }]}
            >
              <View style={[styles.iconTile, { backgroundColor: theme.wash }]}>
                <Icon size={18} color={theme.text} strokeWidth={1.9} />
              </View>
              <Text
                variant="body-strong"
                style={[styles.name, { color: theme.text }]}
                numberOfLines={1}
              >
                {name}
              </Text>
              <View style={styles.right}>
                {row.tone === 'neutral' ? (
                  <StatusPill label={statusLabel} tone="neutral" boxed />
                ) : (
                  <ToneTag label={statusLabel} tone={row.tone} />
                )}
                {mayOpen ? <ChevronRight size={18} color={theme.meta} /> : null}
              </View>
            </Pressable>
          );
        })}
      </ListCard>
    </Band>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    minHeight: 56,
    paddingHorizontal: tokens.owner.controls.cardPadding,
    paddingVertical: tokens.space[2],
  },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    lineHeight: 20,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    flexShrink: 0,
  },
});
