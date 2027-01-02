import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useTheme } from '@/ui/theme';
import { useGuestSession } from './sessionStore';

/**
 * Pages for guests at a table they scanned: the game, reviews, Wi-Fi, loyalty,
 * offers. Someone who came from the venue's link (online ordering) is sent to its menu instead,
 * so the two kinds of guest never see each other's pages (Clarke, 2026-11-16).
 */
export function TableOnly({ slug, children }: { slug: string; children: ReactNode }) {
  const theme = useTheme();
  const hydrated = useGuestSession((state) => state.hydrated);
  const atTable = useGuestSession((state) => state.slug === slug && Boolean(state.tableCode));
  // On phones the saved visit loads a moment after start: wait on the themed canvas instead of flashing white.
  if (!hydrated) return <View style={[styles.fill, { backgroundColor: theme.bg }]} />;
  if (!atTable) return <Redirect href={`/${slug}`} />;
  return children;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
