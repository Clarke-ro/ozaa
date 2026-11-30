import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Bell, Globe, Info, ReceiptText, Share2, X } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { VenuePublic } from '@/lib/api/types';
import { describeHours } from '@/lib/time';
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
import { useShareVenue } from './useShareVenue';
import { VenueFacts } from './VenueFacts';

/**
 * The ☰ side menu on the online page (design canvas, 30 Nov 2026), in three parts instead of one
 * long list: the venue (logo, name, open or closed), its facts as tiles, then "Your visit" with
 * Your orders and Notifications. Language, Share and About sit in a small row at the bottom.
 */
export function OnlineMenuSheet({
  venue,
  open,
  onClose,
}: {
  venue: VenuePublic;
  open: boolean;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const notes = useGuestNotes(venue.slug);
  const share = useShareVenue(venue);
  const [languageOpen, setLanguageOpen] = useState(false);
  const language = languageByCode(i18n.language);
  const hours = describeHours(venue.hours, new Date());
  const go = (path: string) => {
    onClose();
    router.push(path as never);
  };

  const visit: { key: string; icon: LucideIcon; label: string; badge?: number; path: string }[] = [
    { key: 'orders', icon: ReceiptText, label: t('myOrders.open'), path: `/${venue.slug}/orders` },
    {
      key: 'notes',
      icon: Bell,
      label: t('online.notifications'),
      badge: notes.unseen,
      path: `/${venue.slug}/notifications`,
    },
  ];
  const small: {
    key: string;
    icon: LucideIcon;
    label: string;
    a11y?: string;
    onPress: () => void;
  }[] = [
    {
      key: 'language',
      icon: Globe,
      label: language.label,
      a11y: t('home.chooseLanguage'),
      onPress: () => setLanguageOpen(true),
    },
    {
      key: 'share',
      icon: Share2,
      label: share.copied ? t('home.linkCopied') : t('online.share'),
      onPress: share.share,
    },
    {
      key: 'about',
      icon: Info,
      label: t('online.aboutShort'),
      a11y: t('online.about', { name: venue.name }),
      onPress: () => go(`/${venue.slug}/about`),
    },
  ];

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: theme.scrim }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('online.closeMenu')}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.panel, { backgroundColor: theme.white }]}>
          <View style={[styles.head, { borderColor: theme.line }]}>
            <View style={styles.headRow}>
              <VenueLogo venue={venue} size={52} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('online.closeMenu')}
                onPress={onClose}
                style={[styles.close, { backgroundColor: theme.wash }]}
              >
                <X size={18} color={theme.text} strokeWidth={2} />
              </Pressable>
            </View>
            <Text variant="display-m" numberOfLines={2}>
              {venue.name}
            </Text>
            <View
              style={[
                styles.status,
                { backgroundColor: hours.open ? theme.successTint : theme.wash },
              ]}
            >
              <View
                style={[styles.dot, { backgroundColor: hours.open ? theme.success : theme.meta }]}
              />
              <Text variant="caption" style={styles.strong}>
                {hours.text}
              </Text>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <VenueFacts venue={venue} />
            <View style={styles.group}>
              <Text variant="caption" style={[styles.label, { color: theme.meta }]}>
                {t('online.yourVisit')}
              </Text>
              <View style={styles.pair}>
                {visit.map(({ key, icon: Icon, label, badge, path }) => (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    onPress={() => go(path)}
                    style={({ pressed }) => [
                      styles.visit,
                      { borderColor: theme.line },
                      pressed && { backgroundColor: theme.wash },
                    ]}
                  >
                    <Icon size={22} color={theme.text} strokeWidth={2} />
                    <Text variant="body" style={styles.strong}>
                      {label}
                    </Text>
                    {badge ? (
                      <View style={[styles.badge, { backgroundColor: theme.fill }]}>
                        <Text variant="caption" style={[styles.badgeText, { color: theme.onFill }]}>
                          {badge}
                        </Text>
                      </View>
                    ) : null}
                  </Pressable>
                ))}
              </View>
            </View>
          </ScrollView>

          <View style={[styles.foot, { borderColor: theme.line }]}>
            {small.map(({ key, icon: Icon, label, a11y, onPress }) => (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={a11y ?? label}
                onPress={onPress}
                style={({ pressed }) => [
                  styles.pill,
                  { backgroundColor: pressed ? theme.line : theme.wash },
                ]}
              >
                <Icon size={15} color={theme.text} strokeWidth={2} />
                <Text variant="caption" numberOfLines={1} style={styles.strong}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
      <LanguagePicker
        open={languageOpen}
        selected={language.code}
        onChoose={(code: LanguageCode) => {
          void chooseLanguage(code);
        }}
        onClose={() => setLanguageOpen(false)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  panel: { width: '87%', maxWidth: 360, height: '100%' },
  head: {
    paddingHorizontal: tokens.space[4],
    paddingTop: tokens.space[5],
    paddingBottom: tokens.space[4] + 2,
    gap: tokens.space[2] + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  status: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2] - 2,
    paddingHorizontal: tokens.space[2] + 2,
    paddingVertical: tokens.space[1],
    borderRadius: tokens.radius.full,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  strong: { fontFamily: guestFont.strong },
  body: { padding: tokens.space[4], gap: tokens.space[5] + 2 },
  group: { gap: tokens.space[2] + 2 },
  label: { fontFamily: guestFont.strong, textTransform: 'uppercase', letterSpacing: 0.6 },
  pair: { flexDirection: 'row', gap: tokens.space[2] + 2 },
  visit: {
    flex: 1,
    padding: tokens.space[3] + 2,
    gap: tokens.space[2] + 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    borderCurve: 'continuous',
  },
  badge: {
    position: 'absolute',
    top: tokens.space[3],
    right: tokens.space[3],
    minWidth: 20,
    height: 20,
    paddingHorizontal: tokens.space[1],
    borderRadius: tokens.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 12, lineHeight: 14, fontFamily: guestFont.strong },
  foot: {
    flexDirection: 'row',
    gap: tokens.space[2],
    paddingHorizontal: tokens.space[4],
    paddingTop: tokens.space[3] + 2,
    paddingBottom: tokens.space[5],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pill: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[1] + 2,
    paddingHorizontal: tokens.space[2],
    borderRadius: tokens.radius.full,
  },
});
