import { Redirect } from 'expo-router';

// Sales is the first tab of Analytics now (Clarke, 8 Dec 2026). Old links land there.
export default function Route() {
  return <Redirect href="/owner/analytics" />;
}
