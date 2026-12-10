import { Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Bike, ChevronRight, Globe, QrCode, Store, type LucideIcon } from 'lucide-react-native';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import { STATUS_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { canOpen } from '../../chrome/nav';
import { ownerKeys } from '../../data/keys';
import { ListCard, StatusPill, ToneTag } from '../../kit';
import { Band } from './Band';
import { buildChannelRows, type ChannelRow, type ChannelRowId } from './channelRows';
import { SectionHead } from './SectionHead';

// Chowdeck's brand green, matching ChannelTag.tsx so staff recognize it instantly everywhere.
const CHOWDECK_BG = '#0B5E43';
const CHOWDECK_INK = '#FFFFFF';

const CHANNEL_ICONS: Record<ChannelRowId, LucideIcon> = {
  table: QrCode,
  counter: Store,
  online: Globe,
  chowdeck: Bike,
};

/**
 * Vivid hairline-grouped card showing every order channel (Table QR, Counter POS, Online menu,
 * Chowdeck) with a distinct coloured icon tile and live 6 px status tag.
 */
export function ChannelsCard({ venueId }: { venueId: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const canManage = canOpen(role, '/owner/integrations');
  const tones = STATUS_TONES[theme.scheme];

  const channels = useQuery({
    queryKey: ownerKeys.channels(venueId),
    queryFn: () => api.ownerListChannels(venueId),
    enabled: Boolean(venueId) && canManage,
  });

  if (!canManage) return null;

  const rows = buildChannelRows(channels.data?.channels ?? []);

  const tileColors = (row: ChannelRow): { bg: string; ink: string } => {
    switch (row.id) {
      case 'table':
        return { bg: theme.tint, ink: theme.badgeInk };
      case 'counter':
        return { bg: tones.info.bg, ink: tones.info.ink };
      case 'online':
        return row.status === 'live'
          ? { bg: tones.success.bg, ink: tones.success.ink }
          : { bg: theme.wash, ink: theme.muted };
      case 'chowdeck':
        return { bg: CHOWDECK_BG, ink: CHOWDECK_INK };
    }
  };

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
          const colors = tileColors(row);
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
              <View style={[styles.iconTile, { backgroundColor: colors.bg }]}>
                <Icon size={18} color={colors.ink} strokeWidth={2.1} />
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
    minHeight: 58,
    paddingHorizontal: tokens.owner.controls.cardPadding,
    paddingVertical: tokens.space[2],
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    lineHeight: 20,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    flexShrink: 0,
  },
});
