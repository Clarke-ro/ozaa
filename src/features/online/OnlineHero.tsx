import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { VenuePublic } from '@/lib/api/types';
import { env } from '@/lib/env';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { onlineOrderingOf } from '@/lib/onlineOrdering';
import { ActiveOrderStrip } from '@/features/history';
import { modeChoices } from '@/features/orders';
import { shareVenueLink } from '@/features/venue';
import { ClosedStrip } from './ClosedStrip';
import { ModeSwitchFor } from './ModeSwitchFor';
import { OnlineBanner } from './OnlineBanner';
import { OnlineTopBar } from './OnlineTopBar';
import { VenueInfoCard } from './VenueInfoCard';

/** From this width the name and the info card sit side by side. */
const WIDE = 900;

/**
 * The top of the online page (the venue's own link), laid out like a storefront: a white top bar,
 * a closed strip when closed, the banner with the round logo, then the name and description with
 * the info card beside them (stacked on phones). Phones get the Pickup / Delivery switch here;
 * wide screens have it in the top bar. It scrolls away; the menu below is what customers came for.
 */
export function OnlineHero({ venue, topInset }: { venue: VenuePublic; topInset: number }) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);

  const share = () => {
    const origin = globalThis.location?.origin;
    const base =
      typeof origin === 'string' && origin.startsWith('http') ? origin : env.EXPO_PUBLIC_SITE_URL;
    void shareVenueLink(`${base}/${venue.slug}`, venue.name).then((result) => {
      if (result === 'copied') setCopied(true);
    });
  };
  const bothModes = modeChoices(onlineOrderingOf(venue.onlineOrdering)).length === 2;
  const description = venue.description[i18n.language as 'en'] ?? venue.description.en;

  return (
    <View style={{ backgroundColor: theme.white }}>
      <OnlineTopBar venue={venue} topInset={topInset} wide={wide} />
      <ClosedStrip venue={venue} />
      <View style={styles.body}>
        <OnlineBanner venue={venue} wide={wide} />
        <View style={[styles.about, wide && styles.aboutWide]}>
          <View style={[styles.words, wide && styles.wordsWide]}>
            <Text variant={wide ? 'display-l' : 'display-m'} accessibilityRole="header">
              {venue.name}
            </Text>
            {description ? (
              <Text variant="body" style={{ color: theme.muted }}>
                {description}
              </Text>
            ) : null}
            {wide ? null : <ModeSwitchFor venue={venue} />}
          </View>
          <View style={wide ? styles.cardWide : null}>
            <VenueInfoCard venue={venue} onShare={share} showPickup={wide || !bothModes} />
            {copied ? (
              <Text variant="caption" style={[styles.copied, { color: theme.muted }]}>
                {t('home.linkCopied')}
              </Text>
            ) : null}
          </View>
        </View>
        <ActiveOrderStrip slug={venue.slug} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: tokens.grid.mobile.margin,
    paddingTop: tokens.space[4],
    paddingBottom: tokens.space[4],
    gap: tokens.space[5],
  },
  about: { gap: tokens.space[4] },
  aboutWide: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[8] },
  words: { gap: tokens.space[3] },
  wordsWide: { flex: 1, maxWidth: 720 },
  cardWide: { width: 360, marginStart: 'auto' },
  copied: { marginTop: tokens.space[2], textAlign: 'center' },
});
