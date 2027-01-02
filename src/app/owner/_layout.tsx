import '@/i18n/owner';
import { useEffect, type ReactNode } from 'react';
import { Redirect, Stack, usePathname, type Href } from 'expo-router';
import { useColorScheme, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useFreshOwnerToken, useOwnerSession } from '@/features/session';
import { homeHrefForRole, OwnerChrome, useOwnerPrefs, useVenueLive } from '@/features/owner';
import { isOwnerQuery } from '@/lib/queryPersist';
import { cravinsOwnerDarkTheme, cravinsOwnerTheme, ThemeProvider } from '@/ui/theme';

// Clerk starts around the owner pages in real-server builds only (src/lib/auth). Mock builds sign
// in with the demo code and never load Clerk.
const ClerkGate: (props: { children: ReactNode }) => ReactNode =
  process.env.EXPO_PUBLIC_API_MODE === 'http'
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports -- keeps Clerk out of mock builds
      (require('@/lib/auth/OwnerClerkProvider') as typeof import('@/lib/auth/OwnerClerkProvider'))
        .OwnerClerkProvider
    : ({ children }) => children;

export default function OwnerLayout() {
  return (
    <ClerkGate>
      <OwnerArea />
    </ClerkGate>
  );
}

function OwnerArea() {
  useFreshOwnerToken();
  useVenueLive();
  const token = useOwnerSession((state) => state.accessToken);
  const hydrated = useOwnerSession((state) => state.hydrated);
  const role = useOwnerSession((state) => state.role);
  const postLoginHref = useOwnerSession((state) => state.postLoginHref);
  const clearPostLoginHref = useOwnerSession((state) => state.clearPostLoginHref);
  const path = usePathname();
  const client = useQueryClient();
  // However the sign-in ended (Sign out, or an expired session), the next person on this device
  // must not see the last account's orders or customers.
  useEffect(() => {
    if (hydrated && !token) client.removeQueries({ predicate: (q) => isOwnerQuery(q.queryKey) });
  }, [hydrated, token, client]);
  // Clear the one-shot post-login target (e.g. /owner/setup after onboarding) once we left login.
  useEffect(() => {
    if (postLoginHref && path !== '/owner/login') clearPostLoginHref();
  }, [postLoginHref, path, clearPostLoginHref]);
  // Light, dark, or the device's own setting, as chosen in Settings. Guest pages stay light.
  const device = useColorScheme();
  const appearance = useOwnerPrefs((state) => state.appearance);
  const dark = appearance === 'system' ? device === 'dark' : appearance === 'dark';
  const theme = dark ? cravinsOwnerDarkTheme : cravinsOwnerTheme;
  const login = path === '/owner/login';
  if (!hydrated) return <View style={{ flex: 1, backgroundColor: theme.bg }} />;
  if (!token && !login) return <Redirect href="/owner/login" />;
  // Already signed in: skip the form and land where sign-in (or onboarding) sent them.
  if (token && login) {
    return <Redirect href={(postLoginHref ?? homeHrefForRole(role ?? 'waiter')) as Href} />;
  }
  if (login) {
    return (
      <ThemeProvider theme={theme}>
        <Stack screenOptions={{ headerShown: false }} />
      </ThemeProvider>
    );
  }
  return (
    <ThemeProvider theme={theme}>
      <OwnerChrome>
        <Stack
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }}
        />
      </OwnerChrome>
    </ThemeProvider>
  );
}
