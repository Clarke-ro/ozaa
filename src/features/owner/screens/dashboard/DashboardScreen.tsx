import { Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { describeHours } from '@/lib/time';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { LocationSwitcher } from '../../chrome/LocationSwitcher';
import { useOwnerLayout } from '../../chrome/layout';
import { canOpen } from '../../chrome/nav';
import { DeskWait, OwnerPage, SkeletonBlock } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import { useOwnerPollMs } from '../../data/liveState';
import { HeaderAdd } from '../../kit';
import { ChannelsCard } from './ChannelsCard';
import { dayPart } from './greeting';
import { HighlightsRow } from './HighlightsRow';
import { NeedsYou } from './NeedsYou';
import { QuickActions } from './QuickActions';
import { SetupList } from './SetupList';
import { StatsRow } from './StatsRow';

const SKELETON = tokens.space[16] + tokens.space[12];

/**
 * Overview (Today): a calm, scannable command centre in one centred column.
 * Header: greeting, clickable Open/Closed status chip, and one primary "New order" button.
 * Body: venue-tinted sales hero + live operational KPIs, grouped Needs you alerts, Guest rating
 * (stars) + Menu scans (scan icon), Order channels with crisp icons, grouped Setup checklist, and
 * a slim mobile shortcut bar.
 */
export function DashboardScreen() {
  // Slower while the live stream is open; see useVenueLive.
  const pollMs = useOwnerPollMs();
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { wide } = useOwnerLayout();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const firstName = useOwnerSession((state) => state.firstName);
  const role = useOwnerSession((state) => state.role) ?? 'waiter';

  const desk = useQuery({
    queryKey: ownerKeys.dashboard(venueId),
    queryFn: () => api.ownerGetDashboard(venueId),
    enabled: Boolean(venueId),
    refetchInterval: pollMs,
  });
  const venue = useQuery({
    queryKey: ownerKeys.venue(venueId),
    queryFn: () => api.ownerGetVenue(venueId),
    enabled: Boolean(venueId),
  });

  // Good morning or evening by the venue's clock, not the phone's.
  const now = new Date();
  const timeZone = venue.data?.hours.timezone;
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone }).format(now),
  );
  const part = dayPart(hour);
  const title = firstName
    ? t(`ownerDash.greet.${part}`, { name: firstName })
    : t(`ownerDash.greetPlain.${part}`);

  const hoursStatus = venue.data?.hours ? describeHours(venue.data.hours, now) : null;
  const canEditHours = canOpen(role, '/owner/hours');
  const canCreateOrder = canOpen(role, '/owner/pos');

  const statusChip = hoursStatus ? (
    <Pressable
      accessibilityRole={canEditHours ? 'button' : undefined}
      accessibilityLabel={hoursStatus.text}
      disabled={!canEditHours}
      onPress={() => router.push('/owner/hours' as Href)}
      style={({ pressed }) => [
        styles.statusPill,
        {
          backgroundColor: theme.surface,
          borderColor: theme.line,
        },
        pressed && { backgroundColor: theme.wash },
      ]}
    >
      <View
        style={[
          styles.statusDot,
          { backgroundColor: hoursStatus.open ? theme.success : theme.meta },
        ]}
      />
      <Text
        variant="caption"
        style={[styles.statusText, { color: theme.text, fontFamily: theme.fonts.strong }]}
        numberOfLines={1}
      >
        {hoursStatus.open ? t('ownerDash.status.open') : t('ownerDash.status.closed')}
      </Text>
    </Pressable>
  ) : undefined;

  const d = desk.data;

  return (
    <OwnerPage
      title={title}
      bell
      compactTitle
      // Phones: the location sits at the top, in the bar. Wide screens have it in the sidebar.
      barStart={<LocationSwitcher variant="chip" />}
      switcher
      tools={wide ? statusChip : undefined}
      action={
        canCreateOrder ? (
          <HeaderAdd
            label={t('ownerDash.newOrder')}
            onPress={() => router.push('/owner/pos' as Href)}
          />
        ) : undefined
      }
    >
      <DeskWait
        loading={desk.isPending}
        error={desk.isError}
        onRetry={() => void desk.refetch()}
        skeleton={
          <>
            <SkeletonBlock height={SKELETON} />
            <SkeletonBlock height={SKELETON} />
          </>
        }
      >
        {d ? (
          <View style={wide ? styles.stack : styles.stackPhone}>
            {!wide && statusChip ? <View style={styles.phoneStatus}>{statusChip}</View> : null}
            <StatsRow dashboard={d} />
            <NeedsYou />
            <HighlightsRow dashboard={d} />
            <ChannelsCard venueId={venueId} />
            <SetupList />
            <QuickActions />
          </View>
        ) : null}
      </DeskWait>
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[8] },
  stackPhone: { gap: tokens.space[6] },
  phoneStatus: { alignSelf: 'flex-start', marginBottom: -8 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: tokens.radius.full,
    borderWidth: 1,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: { fontSize: 13, lineHeight: 18 },
});
