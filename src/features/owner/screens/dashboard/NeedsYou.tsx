import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react-native';
import type { OwnerNotification } from '@/lib/api/types';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme, type Theme } from '@/ui/theme';
import { canOpen } from '../../chrome/nav';
import { feedHref, useMarkRead, useOwnerFeed } from '../../data/useOwnerFeed';
import { ListCard } from '../../kit';
import { agoLabel } from '../notifications/agoLabel';
import { Band } from './Band';
import { SectionHead } from './SectionHead';

const MAX = 5;

function dotColor(kind: OwnerNotification['kind'], theme: Theme): string {
  switch (kind) {
    case 'call':
      return theme.error;
    case 'order':
      return theme.fill;
    case 'bill':
      return theme.warning;
    default:
      return theme.meta;
  }
}

/**
 * What still needs someone right now, grouped cleanly inside one hairline ListCard: open calls,
 * new orders, bills, and unhappy notes. Uses the same feed as Notifications so the two never
 * disagree. Hidden when nothing waits.
 */
export function NeedsYou() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const feed = useOwnerFeed();
  const markRead = useMarkRead();
  const waiting = (feed.data?.items ?? []).filter((item) => item.needsAction);
  if (waiting.length === 0) return null;
  const now = feed.dataUpdatedAt;
  const seeAll = canOpen(role, '/owner/notifications')
    ? () => router.push('/owner/notifications' as Href)
    : undefined;

  return (
    <Band>
      <SectionHead
        title={t('ownerNotes.pinned')}
        badge={String(waiting.length)}
        action={seeAll ? t('ownerDash.seeAll') : undefined}
        onAction={seeAll}
      />
      <ListCard>
        {waiting.slice(0, MAX).map((item) => {
          const when = agoLabel(t, item.createdAt, now);
          const unread = item.readAt === null;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="link"
              accessibilityLabel={[
                unread ? t('ownerNotes.unread') : null,
                item.title,
                item.detail,
                when,
              ]
                .filter(Boolean)
                .join(', ')}
              onPress={() => {
                if (unread) markRead.mutate([item.id]);
                router.push(feedHref(item) as Href);
              }}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.wash }]}
            >
              <View style={[styles.dot, { backgroundColor: dotColor(item.kind, theme) }]} />
              <Text
                style={[
                  styles.title,
                  {
                    color: theme.text,
                    fontFamily: theme.fonts.regular,
                  },
                ]}
                numberOfLines={1}
              >
                {item.title}
              </Text>
              <Text style={[styles.when, { color: theme.meta }]} numberOfLines={1}>
                {when}
              </Text>
              <ChevronRight size={18} color={theme.meta} />
            </Pressable>
          );
        })}
      </ListCard>
    </Band>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    minHeight: 54,
    paddingHorizontal: tokens.owner.controls.cardPadding,
    paddingVertical: tokens.space[2],
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: tokens.owner.type.rowLabel.size,
    lineHeight: tokens.owner.type.rowLabel.line,
  },
  when: {
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 0,
  },
});
