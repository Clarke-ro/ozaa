import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { guestHomeHref, TableOnly, useGuestSession } from '@/features/session';
import { SimpleScreen } from '@/features/pages';
import { EVENTS_ENABLED } from '@/lib/features';

export default function Route() {
  const { venue } = useLocalSearchParams<{ venue: string }>();
  const slug = venue ?? '';
  const hydrated = useGuestSession((state) => state.hydrated);
  const tableCode = useGuestSession((state) => (state.slug === slug ? state.tableCode : null));
  if (!EVENTS_ENABLED) {
    if (!hydrated) return null;
    return <Redirect href={guestHomeHref(slug, tableCode) as Href} />;
  }
  return (
    <TableOnly slug={slug}>
      <SimpleScreen slug={slug} kind="events" />
    </TableOnly>
  );
}
