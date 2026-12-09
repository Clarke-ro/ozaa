import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Inbox, Shield } from 'lucide-react-native';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { PageTabs } from '../../chrome/PageTabs';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import { EmptyCard, SearchBox, toast } from '../../kit';
import { AskCravinsAiScreen } from '../ai/AskCravinsAiScreen';
import { FeedbackCard } from './FeedbackCard';
import { useNow } from '@/lib/useNow';
import { matchesSearch } from './feedbackSearch';

type Tab = 'new' | 'archived' | 'ai';

export function FeedbackScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const client = useQueryClient();
  const [tab, setTab] = useState<Tab>('new');
  const [search, setSearch] = useState('');
  const now = useNow(60_000);
  const query = search.trim();

  // The search is never sent: it is matched here on the device, so a guest's phone number typed
  // into it can't land in a web address and the logs that keep them (privacy rule, AGENTS.md).
  const list = useQuery({
    queryKey: [...ownerKeys.feedback(venueId), tab],
    queryFn: () =>
      api.ownerListFeedback(venueId, { state: tab === 'archived' ? 'archived' : 'new' }),
    enabled: Boolean(venueId) && tab !== 'ai',
    placeholderData: keepPreviousData,
  });

  const archive = useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
      api.ownerArchiveFeedback(venueId, id, { archived }),
    onSuccess: (_data, { archived }) => {
      void client.invalidateQueries({ queryKey: ownerKeys.feedback(venueId) });
      toast.success(archived ? t('ownerFeedback.archived') : t('ownerFeedback.restored'));
    },
    onError: () => toast.error(t('ownerKit.saveFailed')),
  });

  // Newest first, as on the canvas.
  const items = (list.data?.items ?? [])
    .filter((item) => matchesSearch(item, query))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <OwnerPage
      title={t('owner.feedback')}
      // The search sits in the header (Clarke, 1 Dec 2026); Ask AI has nothing to search.
      tools={
        tab === 'ai' ? undefined : (
          <SearchBox value={search} onChange={setSearch} label={t('ownerFeedback.search')} fixed />
        )
      }
      tabs={
        <PageTabs<Tab>
          label={t('ownerFeedback.show')}
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'new', label: t('ownerFeedback.new') },
            { id: 'archived', label: t('ownerFeedback.archivedTab') },
            { id: 'ai', label: t('ownerFeedback.ask') },
          ]}
        />
      }
    >
      {tab === 'ai' ? (
        <AskCravinsAiScreen venueId={venueId} />
      ) : (
        <>
          <View style={styles.toolbar}>
            <View style={styles.note}>
              <Shield size={14} color={theme.muted} />
              <Text variant="caption" style={{ color: theme.muted }}>
                {t('ownerFeedback.delay')}
              </Text>
            </View>
          </View>
          <DeskWait
            loading={list.isPending}
            error={list.isError}
            onRetry={() => void list.refetch()}
          >
            {items.length === 0 ? (
              <EmptyCard
                icon={Inbox}
                title={
                  query
                    ? t('ownerFeedback.noMatch')
                    : tab === 'archived'
                      ? t('ownerFeedback.noArchived')
                      : t('ownerFeedback.empty')
                }
                description={query ? t('ownerFeedback.noMatchBody') : t('ownerFeedback.emptyBody')}
              />
            ) : (
              <View style={styles.list}>
                {items.map((item) => (
                  <View key={item.id}>
                    <FeedbackCard
                      now={now}
                      item={item}
                      busy={archive.isPending && archive.variables?.id === item.id}
                      onArchive={(archived) => archive.mutate({ id: item.id, archived })}
                    />
                  </View>
                ))}
              </View>
            )}
          </DeskWait>
        </>
      )}
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  toolbar: { gap: tokens.space[2] },
  note: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  list: { gap: tokens.owner.controls.listGap },
});
