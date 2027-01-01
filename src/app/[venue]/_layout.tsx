import { StyleSheet, useColorScheme, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { guestScheme, isPublished, menuStyleOf } from '@/lib/menuStyle';
import { tokens } from '@/theme/tokens';
import { SafeScreen } from '@/ui/Screen';
import { LoadingState, NotOpenState } from '@/ui/states';
import { Text } from '@/ui/Text';
import { themeFromAccent, ThemeProvider } from '@/ui/theme';
import { useVenue, VenueHead } from '@/features/venue';
import type { FontPair } from '@/ui/theme';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export default function VenueLayout() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ venue: string }>();
  // Only a well-formed slug reaches the API; anything else shows as not found.
  const raw = typeof params.venue === 'string' ? params.venue : null;
  const invalidSlug = raw !== null && !SLUG.test(raw);
  const slug = raw !== null && SLUG.test(raw) ? raw : '';
  const venue = useVenue(slug);
  const font = venue.data?.theme.fontPair;
  const fontPair: FontPair =
    font === 'serif' || font === 'bold' || font === 'cravins' ? font : 'cravins';
  const phone = useColorScheme();
  // Light unless the venue chose dark, or chose auto and the guest's phone is dark.
  const scheme = guestScheme(menuStyleOf(venue.data?.menuStyle).colorScheme, phone);
  const theme = themeFromAccent(venue.data?.theme.accent, fontPair, scheme);
  const published = venue.data && isPublished(venue.data);
  return (
    <ThemeProvider theme={theme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {published ? <VenueHead venue={venue.data} /> : null}
      {/* Malformed slugs stop here; unpublished venues show NotOpenState once loaded. */}
      {invalidSlug ? (
        <SafeScreen>
          <View style={styles.missing}>
            <Text variant="title" accessibilityRole="header" style={styles.center}>
              {t('notFound.title')}
            </Text>
            <Text variant="body" style={[styles.center, { color: theme.muted }]}>
              {t('errors.venueNotFound')}
            </Text>
          </View>
        </SafeScreen>
      ) : venue.data && !isPublished(venue.data) ? (
        <NotOpenState />
      ) : (
        <View style={styles.fill}>
          <Stack
            screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }}
          >
            {/* Checkout pages sit over the menu, so on desktop they can slide in from the right
                (SidePanel). On phones each still fills the screen with its own background. */}
            {['order', 'pay', 'status'].map((name) => (
              <Stack.Screen
                key={name}
                name={name}
                options={{
                  presentation: 'transparentModal',
                  animation: 'fade',
                  contentStyle: { backgroundColor: 'transparent' },
                }}
              />
            ))}
          </Stack>
          {/* Keep Stack mounted while loading so Expo Router resolves child routes without flashing unpublished content. */}
          {slug && venue.isLoading ? (
            <View style={StyleSheet.absoluteFill}>
              <LoadingState />
            </View>
          ) : null}
        </View>
      )}
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  missing: {
    flex: 1,
    padding: tokens.space[8],
    gap: tokens.space[3],
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
});
