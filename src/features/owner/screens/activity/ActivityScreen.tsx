import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { BookOpen, Calendar } from 'lucide-react-native';
import { api } from '@/lib/api';
import type { ActivityCategory, ActivityLogEntry } from '@/lib/api/types';
import { canLogShiftNote, visibleCategoriesForRole } from '@/lib/activityLog';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import {
  downloadCsv,
  EmptyCard,
  FilterChipBar,
  ListCard,
  ModalSheet,
  PeriodSelect,
  SearchBox,
  toast,
} from '../../kit';
import { SectionHead } from '../dashboard/SectionHead';
import { ActivityDetail } from './ActivityDetail';
import {
  buildActivityCsv,
  groupActivityByDay,
  periodSinceIso,
  type ActivityPeriod,
} from './activityModel';
import { ActivityRow } from './ActivityRow';
import { CATEGORY_ICON } from './categoryMeta';
import { ShiftNoteSheet } from './ShiftNoteSheet';

type CategoryFilter = 'all' | ActivityCategory;

const PERIODS: readonly ActivityPeriod[] = ['today', '7d', '30d', 'all'];
const PAGE_SIZE = 40;

/**
 * Restaurant Log Book (`/owner/activity`): append-only record of shifts, orders,
 * payments, tables, menu changes, stock, loyalty, guest reviews/feedback, and settings.
 */
export function ActivityScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { wide } = useOwnerLayout();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const venue = useQuery({
    queryKey: ownerKeys.venue(venueId),
    queryFn: () => api.ownerGetVenue(venueId),
    enabled: Boolean(venueId),
  });
  const currency = venue.data?.currency ?? 'GHS';

  const [openedAt] = useState(() => Date.now());
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [period, setPeriod] = useState<ActivityPeriod>('7d');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [mobilePicked, setMobilePicked] = useState<ActivityLogEntry | null>(null);
  const [shiftOpen, setShiftOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 200);
    return () => clearTimeout(timer);
  }, [search]);

  const allowedCategories = useMemo(() => visibleCategoriesForRole(role), [role]);
  const sinceIso = useMemo(() => periodSinceIso(period, openedAt), [period, openedAt]);

  const query = useInfiniteQuery({
    queryKey: [...ownerKeys.activity(venueId), category, period, debounced],
    queryFn: ({ pageParam }) =>
      api.ownerListActivityLog(venueId, {
        category: category === 'all' ? undefined : category,
        q: debounced || undefined,
        since: sinceIso,
        limit: PAGE_SIZE,
        cursor: pageParam || undefined,
      }),
    initialPageParam: '',
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(venueId),
  });

  const items = useMemo(
    () => (query.data?.pages ?? []).flatMap((p) => p.items),
    [query.data?.pages],
  );
  const counts = useMemo(() => query.data?.pages[0]?.countsByCategory ?? {}, [query.data?.pages]);
  const totalCount = useMemo(() => Object.values(counts).reduce((sum, n) => sum + n, 0), [counts]);

  const now = query.dataUpdatedAt || openedAt;
  const groups = useMemo(
    () =>
      groupActivityByDay(items, now, {
        today: t('ownerLog.today'),
        yesterday: t('ownerLog.yesterday'),
      }),
    [items, now, t],
  );

  const picked = wide ? (items.find((row) => row.id === pickedId) ?? items[0] ?? null) : null;
  const canLogShift = canLogShiftNote(role);

  const chipOptions = useMemo(() => {
    const allLabel = totalCount > 0 ? `${t('ownerLog.all')} (${totalCount})` : t('ownerLog.all');
    return [
      { id: 'all' as CategoryFilter, label: allLabel },
      ...allowedCategories.map((cat) => {
        const count = counts[cat] ?? 0;
        const base = t(`ownerLog.categories.${cat}`);
        return {
          id: cat as CategoryFilter,
          label: count > 0 ? `${base} (${count})` : base,
          icon: CATEGORY_ICON[cat],
        };
      }),
    ];
  }, [allowedCategories, counts, totalCount, t]);

  const handleExport = async () => {
    if (items.length === 0) return;
    try {
      const csv = buildActivityCsv(items, currency);
      const day = new Date(now).toISOString().slice(0, 10);
      await downloadCsv(csv, `cravins-log-book-${day}.csv`, t('ownerLog.title'));
    } catch {
      toast.error(t('ownerKit.saveFailed'));
    }
  };

  return (
    <OwnerPage
      width="wide"
      toolsBelow
      title={t('ownerLog.title')}
      action={
        <View style={styles.actions}>
          <Button
            label={t('ownerLog.exportCsv')}
            tone="secondary"
            disabled={items.length === 0}
            onPress={() => void handleExport()}
          />
          {canLogShift ? (
            <Button label={t('ownerLog.logShift')} onPress={() => setShiftOpen(true)} />
          ) : null}
        </View>
      }
      tools={
        <View style={[styles.toolbar, wide && styles.toolbarWide]}>
          <View style={styles.searchWrap}>
            <SearchBox
              value={search}
              onChange={setSearch}
              label={t('ownerLog.searchPlaceholder')}
            />
          </View>
          <PeriodSelect<ActivityPeriod>
            label={t('ownerLog.periodLabel')}
            value={period}
            onChange={setPeriod}
            icon={<Calendar size={16} color={theme.muted} />}
            options={PERIODS.map((id) => ({ id, label: t(`ownerLog.periods.${id}`) }))}
          />
        </View>
      }
    >
      <FilterChipBar<CategoryFilter>
        label={t('ownerLog.filterLabel')}
        value={category}
        onChange={setCategory}
        options={chipOptions}
      />

      <DeskWait
        loading={query.isPending}
        error={query.isError}
        onRetry={() => void query.refetch()}
      >
        {items.length === 0 ? (
          <EmptyCard
            icon={BookOpen}
            title={
              debounced || category !== 'all'
                ? t('ownerLog.emptyFilteredTitle')
                : t('ownerLog.emptyTitle')
            }
            description={
              debounced || category !== 'all'
                ? t('ownerLog.emptyFilteredBody')
                : t('ownerLog.emptyBody')
            }
          />
        ) : (
          <View style={[styles.split, wide && styles.splitWide]}>
            <View style={[styles.stack, wide && styles.list]}>
              {groups.map((group) => (
                <View key={group.key} style={styles.group}>
                  <SectionHead title={group.label} badge={String(group.items.length)} />
                  <ListCard>
                    {group.items.map((item) => (
                      <ActivityRow
                        key={item.id}
                        item={item}
                        now={now}
                        currency={currency}
                        selected={wide ? picked?.id === item.id : undefined}
                        onPress={(next) => {
                          if (wide) setPickedId(next.id);
                          else setMobilePicked(next);
                        }}
                      />
                    ))}
                  </ListCard>
                </View>
              ))}
              {query.hasNextPage ? (
                <View style={styles.moreWrap}>
                  <Button
                    label={t('ownerLog.loadMore')}
                    tone="secondary"
                    loading={query.isFetchingNextPage}
                    onPress={() => void query.fetchNextPage()}
                  />
                </View>
              ) : null}
            </View>
            {picked ? (
              <View style={styles.panel}>
                <ActivityDetail key={picked.id} item={picked} now={now} currency={currency} />
              </View>
            ) : null}
          </View>
        )}
      </DeskWait>

      <ShiftNoteSheet venueId={venueId} visible={shiftOpen} onClose={() => setShiftOpen(false)} />

      <ModalSheet
        visible={mobilePicked !== null}
        onClose={() => setMobilePicked(null)}
        title={t('ownerLog.entryTitle')}
      >
        {mobilePicked ? (
          <ActivityDetail
            item={mobilePicked}
            now={now}
            currency={currency}
            inSheet
            onNavigate={() => setMobilePicked(null)}
          />
        ) : null}
      </ModalSheet>
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  toolbar: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: tokens.space[2],
  },
  toolbarWide: { flexWrap: 'nowrap' },
  searchWrap: { flex: 1, minWidth: 200 },
  stack: { gap: tokens.space[8] },
  split: { gap: tokens.space[8] },
  splitWide: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[6] },
  list: { flex: 3, minWidth: 0 },
  panel: { flex: 2, minWidth: 0 },
  group: { gap: tokens.owner.controls.listGap },
  moreWrap: { alignItems: 'center', paddingTop: tokens.space[2] },
});
