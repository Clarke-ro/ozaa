import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BellOff } from 'lucide-react-native';
import type { OwnerNotification, OwnerNotificationKind } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { PageTabs } from '../../chrome/PageTabs';
import { useMarkRead, useOwnerFeed } from '../../data/useOwnerFeed';
import { EmptyCard, ListCard } from '../../kit';
import { SectionHead } from '../dashboard/SectionHead';
import { FeedDetail } from './FeedDetail';
import { FeedRow } from './FeedRow';

type Filter = 'all' | OwnerNotificationKind;
const KINDS: readonly OwnerNotificationKind[] = ['order', 'call', 'bill', 'guest_note', 'review'];

/**
 * Everything that happened today, newest first: what still needs someone on top ("Needs you"),
 * then the rest, each as one card. Slim tabs under the title filter by kind, with unread counts.
 * On a wide screen a tap shows the notification in a panel beside the list (canvas
 * "Notifications"); phones open its screen. Read state is kept per person on the server.
 */
export function NotificationsScreen() {
  const { t } = useTranslation();
  const feed = useOwnerFeed();
  const markRead = useMarkRead();
  const [filter, setFilter] = useState<Filter>('all');
  const { wide } = useOwnerLayout();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const items = feed.data?.items ?? [];
  const counts = feed.data?.countsByKind ?? {};
  // Only show a chip for kinds this person can get, so a waiter isn't offered "Guest notes".
  const kinds = KINDS.filter((kind) => items.some((item) => item.kind === kind));
  const shown = filter === 'all' ? items : items.filter((item) => item.kind === filter);
  const needs = shown.filter((item) => item.needsAction);
  const rest = shown.filter((item) => !item.needsAction);
  const now = feed.dataUpdatedAt;
  const open = (item: OwnerNotification) => {
    if (item.readAt === null) markRead.mutate([item.id]);
  };
  // Wide screens show one in the panel: the one picked, else the top row.
  const inOrder = [...needs, ...rest];
  const picked = wide ? (inOrder.find((item) => item.id === pickedId) ?? inOrder[0] ?? null) : null;
  const row = (item: OwnerNotification) => (
    <FeedRow
      key={item.id}
      item={item}
      now={now}
      onOpen={open}
      onSelect={wide ? (next) => setPickedId(next.id) : undefined}
      selected={picked?.id === item.id}
    />
  );

  return (
    // Wide: the list and its panel need the long-list width.
    <OwnerPage
      width="wide"
      title={t('ownerNotes.title')}
      subtitle={t('ownerNotes.lead')}
      action={
        (feed.data?.unreadCount ?? 0) > 0 ? (
          <Button
            label={t('ownerNotes.markAll')}
            tone="secondary"
            loading={markRead.isPending}
            onPress={() => markRead.mutate(undefined)}
          />
        ) : undefined
      }
      tabs={
        items.length > 0 ? (
          <PageTabs<Filter>
            label={t('ownerNotes.filter')}
            value={filter}
            onChange={setFilter}
            tabs={[
              { id: 'all', label: t('ownerNotes.all'), count: feed.data?.unreadCount },
              ...kinds.map((kind) => ({
                id: kind,
                label: t(`ownerNotes.kinds.${kind}`),
                count: counts[kind] ?? 0,
              })),
            ]}
          />
        ) : undefined
      }
    >
      <DeskWait loading={feed.isPending} error={feed.isError} onRetry={() => void feed.refetch()}>
        {items.length === 0 ? (
          <EmptyCard
            icon={BellOff}
            title={t('ownerNotes.empty')}
            description={t('ownerNotes.emptyBody')}
          />
        ) : (
          <View style={[styles.split, wide && styles.splitWide]}>
            <View style={[styles.stack, wide && styles.list]}>
              {needs.length > 0 ? (
                <View style={styles.group}>
                  <SectionHead title={t('ownerNotes.pinned')} badge={String(needs.length)} />
                  <ListCard>{needs.map(row)}</ListCard>
                </View>
              ) : null}
              {rest.length > 0 ? (
                <View style={styles.group}>
                  <SectionHead title={t('ownerNotes.today')} />
                  <ListCard>{rest.map(row)}</ListCard>
                </View>
              ) : null}
              {shown.length === 0 ? (
                <EmptyCard
                  icon={BellOff}
                  title={t('ownerNotes.emptyFilter')}
                  description={t('ownerNotes.emptyFilterBody')}
                />
              ) : null}
            </View>
            {picked ? (
              <View style={styles.panel}>
                <FeedDetail key={picked.id} item={picked} now={now} />
              </View>
            ) : null}
          </View>
        )}
      </DeskWait>
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  // Canvas: 40 px between groups, 16 px under a title.
  stack: { gap: tokens.space[10] },
  split: { gap: tokens.space[10] },
  // Wide: the list and the picked notification side by side (canvas: 3 to 2).
  splitWide: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[6] },
  list: { flex: 3, minWidth: 0 },
  panel: { flex: 2, minWidth: 0 },
  group: { gap: tokens.owner.controls.listGap },
});
