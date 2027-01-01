import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusScreen } from '@/features/orders';
import { guestHomeHref, useGuestSession } from '@/features/session';
import { SidePanel } from '@/ui/SidePanel';

export default function Route() {
  const { venue, orderId } = useLocalSearchParams<{ venue: string; orderId?: string }>();
  const router = useRouter();
  const slug = venue ?? '';
  const tableCode = useGuestSession((s) => (s.slug === slug ? s.tableCode : null));
  // Desktop: a panel over the menu; closing it goes back to the menu underneath.
  const close = () =>
    router.canGoBack() ? router.back() : router.replace(guestHomeHref(slug, tableCode));
  return (
    <SidePanel onClose={close}>
      <StatusScreen slug={slug} orderId={typeof orderId === 'string' ? orderId : undefined} />
    </SidePanel>
  );
}
