import { useEffect, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { onlineOrderingOf } from '@/lib/onlineOrdering';
import { MenuScreen, useStoreLayout } from '@/features/menu';
import { useGuestSession } from '@/features/session';
import { useVenue } from '@/features/venue';
import { ErrorState, LoadingState } from '@/ui/states';
import { StyleSheet, View } from 'react-native';
import { ClosedStrip } from './ClosedStrip';
import { DesktopQrCard } from './DesktopQrCard';
import { OnlineFooter } from './OnlineFooter';
import { OnlineHero } from './OnlineHero';
import { OnlineTopBar } from './OnlineTopBar';

/**
 * The venue's own link (/slug): online ordering, menu first. Opening it ends any table visit at
 * this venue in this browser, so a customer ordering online never sends an order to a table
 * (table guests have their own home at /slug/t/12).
 */
export function OnlineMenuScreen({ slug }: { slug: string }) {
  const insets = useSafeAreaInsets();
  const venue = useVenue(slug);
  const layout = useStoreLayout();
  // The search field is in the top bar, so the page holds what is typed and the menu reads it.
  const [query, setQuery] = useState('');
  const search = useMemo(() => ({ query, onQuery: setQuery }), [query]);
  const startOnlineVisit = useGuestSession((state) => state.startOnlineVisit);
  // Only once the saved visit has been read back (a moment after start on phones), so the
  // change isn't undone by the old copy arriving later.
  const hydrated = useGuestSession((state) => state.hydrated);
  useEffect(() => {
    if (hydrated) startOnlineVisit(slug);
  }, [slug, hydrated, startOnlineVisit]);

  if (venue.isLoading) return <LoadingState />;
  if (venue.isError || !venue.data) return <ErrorState onRetry={() => void venue.refetch()} />;
  const data = venue.data;
  return (
    <View style={styles.root}>
      <MenuScreen
        slug={slug}
        hero={<OnlineHero venue={data} />}
        search={search}
        topBar={
          <>
            <OnlineTopBar
              venue={data}
              topInset={insets.top}
              wide={layout.wide}
              search={search}
              canOrder={onlineOrderingOf(data.onlineOrdering).enabled}
            />
            <ClosedStrip venue={data} gutter={layout.gutter} />
          </>
        }
        footer={<OnlineFooter venue={data} />}
      />
      <DesktopQrCard slug={slug} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
