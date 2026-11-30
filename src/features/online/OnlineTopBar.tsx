import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Bell, Globe, ReceiptText } from 'lucide-react-native';
import type { VenuePublic } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { guestFont, useTheme } from '@/ui/theme';
import { useGuestNotes } from '@/features/notices';
import {
  chooseLanguage,
  languageByCode,
  LanguagePicker,
  VenueLogo,
  type LanguageCode,
} from '@/features/venue';
import { ModeSwitchFor } from './ModeSwitchFor';

/**
 * The white bar at the top of the online page: logo and name on the left; on wide screens the
 * Pickup / Delivery switch in the middle; Your orders, the bell and language on the right.
 */
export function OnlineTopBar({
  venue,
  topInset,
  wide,
}: {
  venue: VenuePublic;
  topInset: number;
  wide: boolean;
}) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const [languageOpen, setLanguageOpen] = useState(false);
  const language = languageByCode(i18n.language);
  const notes = useGuestNotes(venue.slug);
  const round = [styles.round, { backgroundColor: theme.wash }];

  return (
    <View
      style={[
        styles.bar,
        {
          paddingTop: topInset + tokens.space[3],
          borderColor: theme.line,
          backgroundColor: theme.white,
        },
      ]}
    >
      <View style={styles.identity}>
        <VenueLogo venue={venue} size={36} />
        <Text variant={wide ? 'title' : 'body-strong'} numberOfLines={1} style={styles.name}>
          {venue.name}
        </Text>
      </View>
      {wide ? (
        <View style={styles.middle}>
          <ModeSwitchFor venue={venue} compact />
        </View>
      ) : null}
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('myOrders.open')}
          onPress={() => router.push(`/${venue.slug}/orders`)}
          style={round}
        >
          <ReceiptText color={theme.text} size={18} strokeWidth={2} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('notices.bellA11y', { count: notes.unseen })}
          onPress={() => router.push(`/${venue.slug}/notifications`)}
          style={round}
        >
          <Bell color={theme.text} size={18} strokeWidth={2} />
          {notes.unseen > 0 ? (
            <View style={[styles.badge, { backgroundColor: theme.fill, borderColor: theme.white }]}>
              <Text variant="caption" style={[styles.badgeText, { color: theme.onFill }]}>
                {notes.unseen}
              </Text>
            </View>
          ) : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.chooseLanguage')}
          onPress={() => setLanguageOpen(true)}
          style={[round, wide && styles.lang]}
        >
          <Globe color={theme.text} size={16} strokeWidth={2} />
          {wide ? (
            <Text variant="caption" style={styles.strong}>
              {language.label}
            </Text>
          ) : null}
        </Pressable>
      </View>
      <LanguagePicker
        open={languageOpen}
        selected={language.code}
        onChoose={(code: LanguageCode) => {
          void chooseLanguage(code);
        }}
        onClose={() => setLanguageOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingHorizontal: tokens.grid.mobile.margin,
    paddingBottom: tokens.space[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  identity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2] + 2,
  },
  name: { flexShrink: 1 },
  middle: { width: 300 },
  actions: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: tokens.space[2] },
  round: {
    height: 40,
    minWidth: 40,
    borderRadius: tokens.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lang: { flexDirection: 'row', gap: tokens.space[1] + 2, paddingHorizontal: tokens.space[3] },
  strong: { fontFamily: guestFont.strong },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: tokens.space[1],
    borderRadius: tokens.radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: tokens.type.caption.size - 3,
    lineHeight: 12,
    fontFamily: guestFont.strong,
  },
});
