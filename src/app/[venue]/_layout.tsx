import { useColorScheme } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { guestScheme, isPublished, menuStyleOf } from '@/lib/menuStyle';
import { NotOpenState } from '@/ui/states';
import { themeFromAccent, ThemeProvider } from '@/ui/theme';
import { useVenue, VenueHead } from '@/features/venue';
import type { FontPair } from '@/ui/theme';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export default function VenueLayout() {
  const params = useLocalSearchParams<{ venue: string }>();
  // Only a well-formed slug reaches the API; anything else shows as not found.
  const slug = typeof params.venue === 'string' && SLUG.test(params.venue) ? params.venue : '';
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
      {/* Until the owner publishes, every guest page shows the same "not open yet" page. */}
      {venue.data && !isPublished(venue.data) ? (
        <NotOpenState />
      ) : (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }}>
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
      )}
    </ThemeProvider>
  );
}
