import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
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
 * Header: greeting and one primary "New order" button.
 * Body: charcoal sales hero + live operational KPIs, grouped Needs you alerts, Guest rating
 * (stars) + Menu scans (scan icon), Order channels with crisp icons, grouped Setup checklist, and
 * a slim mobile shortcut bar.
 */
export function DashboardScreen() {
  // Slower while the live stream is open; see useVenueLive.
  const pollMs = useOwnerPollMs();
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

  const canCreateOrder = canOpen(role, '/owner/pos');
  const d = desk.data;

  return (
    <OwnerPage
      title={title}
      bell
      compactTitle
      // Phones: the location sits at the top, in the bar. Wide screens have it in the sidebar.
      barStart={<LocationSwitcher variant="chip" />}
      switcher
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
});
