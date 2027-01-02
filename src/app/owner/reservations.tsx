import { Redirect, type Href } from 'expo-router';
import { homeHrefForRole } from '@/features/owner';
import { ReservationSettingsScreen } from '@/features/owner/screens/reservations/ReservationSettingsScreen';
import { useOwnerSession } from '@/features/session';
import { RESERVATIONS_ENABLED } from '@/lib/features';

export default function Route() {
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  if (!RESERVATIONS_ENABLED) return <Redirect href={homeHrefForRole(role) as Href} />;
  return <ReservationSettingsScreen />;
}
