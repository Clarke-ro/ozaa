import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  BellRing,
  ChevronRight,
  MessageSquareText,
  Receipt,
  Star,
  UtensilsCrossed,
} from 'lucide-react-native';
import type { OwnerNotification } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useRowCard } from '../../kit';
import { feedHref } from '../../data/useOwnerFeed';
import { agoLabel } from './agoLabel';

const ICONS = {
  order: UtensilsCrossed,
  call: BellRing,
  bill: Receipt,
  guest_note: MessageSquareText,
  review: Star,
} as const;

/**
 * One notification: a plain icon, what happened, when, and a dot while it's unread. Tapping marks
 * it read and opens the screen that deals with it. "Unread" is also said in words for screen readers.
 * `compact` is the one-line row on Today ("Needs you"): no icon, the title, then the time on the right.
 * With `onSelect` (Notifications on a wide screen) a tap shows it in the panel beside the list
 * instead of leaving the page; the shown row is shaded.
 */
export function FeedRow({
  item,
  now,
  onOpen,
  compact,
  onSelect,
  selected,
}: {
  onSelect?: (item: OwnerNotification) => void;
  selected?: boolean;
  item: OwnerNotification;
  now: number;
  onOpen: (item: OwnerNotification) => void;
  compact?: boolean;
}) {
  const theme = useTheme();
  const card = useRowCard();
  const { t } = useTranslation();
  const router = useRouter();
  const Icon = ICONS[item.kind];
  const unread = item.readAt === null;
  const when = agoLabel(t, item.createdAt, now);
  return (
    <Pressable
      accessibilityRole={onSelect ? 'button' : 'link'}
      aria-pressed={onSelect ? Boolean(selected) : undefined}
      accessibilityLabel={[unread ? t('ownerNotes.unread') : null, item.title, item.detail, when]
        .filter(Boolean)
        .join(', ')}
      onPress={() => {
        onOpen(item);
        if (onSelect) onSelect(item);
        else router.push(feedHref(item) as Href);
      }}
      style={({ pressed }) => [
        styles.row,
        card,
        compact && styles.compact,
        (pressed || selected) && { backgroundColor: theme.wash },
      ]}
    >
      {compact ? null : <Icon size={20} color={theme.muted} />}
      {compact ? (
        <>
          <Text style={styles.compactTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={[styles.compactWhen, { color: theme.meta }]} numberOfLines={1}>
            {when}
          </Text>
        </>
      ) : (
        // One weight for every title: the orange dot says unread, so the list reads calm.
        <>
          <View style={styles.copy}>
            <Text style={styles.title} numberOfLines={2}>
              {item.title}
            </Text>
            {item.detail ? (
              <Text style={[styles.detail, { color: theme.muted }]} numberOfLines={1}>
                {item.detail}
              </Text>
            ) : null}
          </View>
          <Text style={[styles.when, { color: theme.meta }]} numberOfLines={1}>
            {when}
          </Text>
        </>
      )}
      {unread && !compact ? <View style={[styles.dot, { backgroundColor: theme.fill }]} /> : null}
      {onSelect ? null : <ChevronRight size={20} color={theme.muted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[4],
    minHeight: 64,
    paddingHorizontal: tokens.owner.controls.cardPadding,
    paddingVertical: 10,
  },
  compact: { minHeight: tokens.owner.controls.rowMinHeight, paddingVertical: tokens.space[2] },
  compactTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: tokens.owner.type.rowLabel.size,
    lineHeight: tokens.owner.type.rowLabel.line,
  },
  compactWhen: { fontSize: 14, lineHeight: 20, textAlign: 'right', fontVariant: ['tabular-nums'] },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.regular },
  detail: { fontSize: 13, lineHeight: 18, fontFamily: fontFamily.regular },
  when: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
