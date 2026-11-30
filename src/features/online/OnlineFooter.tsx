import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { VenuePublic } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { guestFont, useTheme } from '@/ui/theme';
import { PANEL_MAX, useStoreLayout } from '@/features/menu';
import { VenueLogo } from '@/features/venue';
import { useShareVenue } from './useShareVenue';

/**
 * The grey footer at the end of the online page (design canvas, 30 Nov 2026): the venue's logo
 * and name, a few links, then "Ordering by Cravins" and the year. Extra room at the bottom keeps
 * it clear of the basket bar.
 */
export function OnlineFooter({ venue }: { venue: VenuePublic }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { wide, gutter } = useStoreLayout();
  const share = useShareVenue(venue);
  const links: { key: string; label: string; onPress: () => void }[] = [
    {
      key: 'about',
      label: t('online.aboutUs'),
      onPress: () => router.push(`/${venue.slug}/about`),
    },
    {
      key: 'orders',
      label: t('myOrders.open'),
      onPress: () => router.push(`/${venue.slug}/orders`),
    },
    ...(venue.phone
      ? [
          {
            key: 'call',
            label: t('online.callUs'),
            onPress: () => void Linking.openURL(`tel:${venue.phone}`),
          },
        ]
      : []),
    {
      key: 'share',
      label: share.copied ? t('home.linkCopied') : t('online.share'),
      onPress: share.share,
    },
  ];

  return (
    <View
      style={[
        styles.footer,
        { backgroundColor: theme.track, paddingHorizontal: gutter || tokens.space[5] },
      ]}
    >
      <View style={styles.inner}>
        <View style={[styles.top, wide && styles.topWide]}>
          <View style={styles.identity}>
            <VenueLogo venue={venue} size={36} />
            <Text variant="title" style={[styles.strong, { color: theme.muted }]}>
              {venue.name}
            </Text>
          </View>
          <View style={styles.links}>
            {links.map((link) => (
              <Pressable
                key={link.key}
                accessibilityRole="link"
                onPress={link.onPress}
                style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}
              >
                <Text variant="body" style={{ color: theme.muted }}>
                  {link.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={[styles.rule, { backgroundColor: theme.meta }]} />
        <View style={styles.bottom}>
          <Text variant="caption" style={{ color: theme.muted }}>
            {t('online.orderingBy')}
          </Text>
          <Text variant="caption" style={{ color: theme.muted }}>
            © {new Date().getFullYear()} {venue.name}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { paddingTop: tokens.space[8], paddingBottom: 120 },
  inner: { width: '100%', maxWidth: PANEL_MAX, alignSelf: 'center', gap: tokens.space[6] },
  top: { gap: tokens.space[5] },
  topWide: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] + 2 },
  strong: { fontFamily: guestFont.strong },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: tokens.space[8],
    rowGap: tokens.space[2],
    maxWidth: 420,
  },
  link: { minHeight: 32, justifyContent: 'center', minWidth: 140 },
  bottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: tokens.space[2],
    marginTop: -tokens.space[2],
  },
  // A soft line on the grey: the meta grey at low strength.
  rule: { height: StyleSheet.hairlineWidth, opacity: 0.4 },
});
