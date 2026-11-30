import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Bell, Globe, Info, ReceiptText, Share2, X } from 'lucide-react-native';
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
import { SheetRow, type SheetRowData } from './SheetRow';
import { useShareVenue } from './useShareVenue';
import { useVenueFacts } from './useVenueFacts';

/**
 * The ☰ side menu on the online page (design canvas, Clarke 30 Nov 2026): the venue with an open
 * or closed line, then one list in three short groups: Order info (pickup, delivery, hours,
 * call), Your visit (orders, notifications) and More (language, share, about).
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
  const facts = useVenueFacts(venue);
  const [languageOpen, setLanguageOpen] = useState(false);
  const language = languageByCode(i18n.language);
  const hours = describeHours(venue.hours, new Date());
  const go = (path: string) => {
    onClose();
    router.push(path as never);
  };

  const groups: { key: string; title: string; rows: SheetRowData[] }[] = [
    { key: 'info', title: t('online.orderInfo'), rows: facts },
    {
      key: 'visit',
      title: t('online.yourVisit'),
      rows: [
        {
          key: 'orders',
          icon: ReceiptText,
          label: t('myOrders.open'),
          onPress: () => go(`/${venue.slug}/orders`),
        },
        {
          key: 'notes',
          icon: Bell,
          label: t('online.notifications'),
          badge: notes.unseen,
          onPress: () => go(`/${venue.slug}/notifications`),
        },
      ],
    },
    {
      key: 'more',
      title: t('online.more'),
      rows: [
        {
          key: 'language',
          icon: Globe,
          label: t('online.language'),
          value: language.label,
          a11y: t('home.chooseLanguage'),
          onPress: () => setLanguageOpen(true),
        },
        {
          key: 'share',
          icon: Share2,
          label: share.copied ? t('home.linkCopied') : t('online.shareMenu'),
          onPress: share.share,
        },
        {
          key: 'about',
          icon: Info,
          label: t('online.about', { name: venue.name }),
          onPress: () => go(`/${venue.slug}/about`),
        },
      ],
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
            <VenueLogo venue={venue} size={44} />
            <View style={styles.names}>
              <Text variant="title" numberOfLines={1}>
                {venue.name}
              </Text>
              <View style={styles.status}>
                <View
                  style={[styles.dot, { backgroundColor: hours.open ? theme.success : theme.meta }]}
                />
                <Text variant="caption" numberOfLines={1} style={{ color: theme.muted }}>
                  {hours.text}
                </Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('online.closeMenu')}
              onPress={onClose}
              style={[styles.close, { backgroundColor: theme.wash }]}
            >
              <X size={18} color={theme.text} strokeWidth={2} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {groups.map((group) => (
              <View key={group.key} style={styles.group}>
                <Text variant="caption" style={[styles.title, { color: theme.meta }]}>
                  {group.title}
                </Text>
                {group.rows.map(({ key, ...row }) => (
                  <SheetRow key={key} {...row} />
                ))}
              </View>
            ))}
          </ScrollView>

          <View style={[styles.foot, { borderColor: theme.line }]}>
            <Text variant="caption" style={{ color: theme.meta }}>
              {t('online.orderingBy')}
            </Text>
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingHorizontal: tokens.space[4],
    paddingTop: tokens.space[5],
    paddingBottom: tokens.space[4],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  names: { flex: 1, minWidth: 0, gap: 2 },
  status: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] - 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingHorizontal: tokens.space[4], paddingBottom: tokens.space[4] },
  group: { paddingTop: tokens.space[4] },
  title: {
    fontFamily: guestFont.strong,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: tokens.space[1],
    paddingBottom: tokens.space[1] + 2,
  },
  foot: {
    paddingHorizontal: tokens.space[4],
    paddingTop: tokens.space[3] + 2,
    paddingBottom: tokens.space[5],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
