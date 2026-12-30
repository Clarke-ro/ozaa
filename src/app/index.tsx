import { Redirect } from 'expo-router';

/** Root opens the owner app directly (which sends signed-out users straight to /owner/login). */
export default function Index() {
  return <Redirect href="/owner" />;
}
