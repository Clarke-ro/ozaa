import { Redirect } from 'expo-router';

/** Legacy /owner/notifications links now open the Restaurant Log Book. */
export default function OwnerNotificationsRedirect() {
  return <Redirect href="/owner/activity" />;
}
