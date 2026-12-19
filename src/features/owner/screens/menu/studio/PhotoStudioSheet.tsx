import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type {
  MenuCategory,
  MenuItem,
  PhotoStudioAction,
  PhotoStudioAllowance,
  PhotoStudioJob,
} from '@/lib/api/types';
import { filterItemsForAction, photoBadgeOf } from '@/lib/menuImport/photoStudioRules';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { FilterChips } from '@/ui/FilterChips';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { ownerKeys } from '../../../data/keys';
import { ModalSheet, SwitchRow, toast } from '../../../kit';
import { BeforeAfterPreview } from './BeforeAfterPreview';
import { StudioDishRow } from './StudioDishRow';
import {
  filterStudioDishes,
  studioCounts,
  type StudioFilter,
  uncleanedRealPhotoIds,
} from './studioState';

/**
 * Photo Studio drawer:
 * - Batch "Clean all photos" transparent cutouts (fast default)
 * - Interactive Before/After comparison stage + Studio retouch + 1-tap Original revert
 * - Opt-in Sample photos for photo-less dishes (OFF by default, blocked from Chowdeck by default)
 */
export function PhotoStudioSheet({
  visible,
  venueId,
  slug,
  sections,
  dishes,
  onClose,
}: {
  visible: boolean;
  venueId: string;
  slug: string;
  sections: MenuCategory[];
  dishes: MenuItem[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const client = useQueryClient();

  const [filter, setFilter] = useState<StudioFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<PhotoStudioJob | null>(null);
  const [allowance, setAllowance] = useState<PhotoStudioAllowance | null>(null);
  const [enableSamples, setEnableSamples] = useState(false);

  const sectionNames = new Map(sections.map((s) => [s.id, s.name.en]));
  const counts = studioCounts(dishes);
  const visibleDishes = filterStudioDishes(dishes, filter);
  const focused = dishes.find((d) => d.id === selectedId) ?? visibleDishes[0] ?? dishes[0] ?? null;

  const cleanAllIds = uncleanedRealPhotoIds(dishes);
  const missingPhotoIds = filterItemsForAction(dishes, 'sample').map((d) => d.id);

  const refreshMenu = () =>
    slug ? client.invalidateQueries({ queryKey: ownerKeys.menu(slug) }) : Promise.resolve();

  const runJob = useMutation({
    mutationFn: (body: { action: PhotoStudioAction; itemIds: string[] }) =>
      api.ownerCreatePhotoStudioJob(venueId, {
        action: body.action,
        itemIds: body.itemIds,
        allowSampleOnChannels: false,
      }),
    onSuccess: (job) => {
      setAllowance(job.allowance);
      if (job.status === 'done') {
        setActiveJob(null);
        void refreshMenu();
        toast.success(t('ownerMenu.studio.doneToast', { count: job.items.length }));
      } else {
        setActiveJob(job);
      }
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : t('ownerKit.saveFailed')),
  });

  const revert = useMutation({
    mutationFn: (itemId: string) => api.ownerRevertItemPhoto(venueId, itemId),
    onSuccess: () => {
      void refreshMenu();
      toast.success(t('ownerMenu.studio.revertedToast'));
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : t('ownerKit.saveFailed')),
  });

  // Poll cleanly while a Photo Studio job is processing.
  useEffect(() => {
    if (!visible || !activeJob || activeJob.status === 'done' || activeJob.status === 'failed') {
      return;
    }
    let alive = true;
    const timer = setTimeout(() => {
      void api
        .ownerGetPhotoStudioJob(venueId, activeJob.id)
        .then((next) => {
          if (!alive) return;
          setAllowance(next.allowance);
          if (next.status === 'done') {
            setActiveJob(null);
            if (slug) void client.invalidateQueries({ queryKey: ownerKeys.menu(slug) });
            toast.success(t('ownerMenu.studio.doneToast', { count: next.items.length }));
          } else if (next.status === 'failed') {
            setActiveJob(null);
            toast.error(next.error ?? t('ownerKit.saveFailed'));
          } else {
            setActiveJob(next);
          }
        })
        .catch(() => {
          if (!alive) return;
          setActiveJob(null);
          toast.error(t('ownerKit.saveFailed'));
        });
    }, 700);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [visible, activeJob, venueId, slug, client, t]);

  const busy = runJob.isPending || revert.isPending || Boolean(activeJob);

  const handleRowQuickAction = (item: MenuItem) => {
    const badge = photoBadgeOf(item.photo);
    if (badge === 'original') runJob.mutate({ action: 'cutout', itemIds: [item.id] });
    else if (badge === 'cutout') runJob.mutate({ action: 'retouch', itemIds: [item.id] });
    else if (badge === 'retouched' || badge === 'sample') revert.mutate(item.id);
  };

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title={t('ownerMenu.studio.title')}
      subtitle={t('ownerMenu.studio.subtitle')}
      drawer
    >
      <View style={styles.stack}>
        <View style={[styles.topBar, { backgroundColor: theme.wash, borderColor: theme.line }]}>
          <View style={styles.topCopy}>
            <Text variant="body-strong">
              {cleanAllIds.length > 0
                ? t('ownerMenu.studio.cleanAllHead', { count: cleanAllIds.length })
                : t('ownerMenu.studio.allCleanHead')}
            </Text>
            <Text variant="caption" style={{ color: theme.muted }}>
              {allowance
                ? t('ownerMenu.studio.allowance', {
                    cutouts: allowance.cutoutsRemaining,
                    retouches: allowance.retouchesRemaining,
                  })
                : t('ownerMenu.studio.cleanAllSub')}
            </Text>
          </View>
          <Button
            label={
              activeJob
                ? t('ownerMenu.studio.working', {
                    done: activeJob.completedCount,
                    total: activeJob.totalCount,
                  })
                : t('ownerMenu.studio.cleanAllBtn', { count: cleanAllIds.length })
            }
            size="md"
            loading={busy && Boolean(activeJob || runJob.isPending)}
            disabled={busy || cleanAllIds.length === 0}
            onPress={() => runJob.mutate({ action: 'cutout', itemIds: cleanAllIds })}
          />
        </View>

        {focused ? (
          <BeforeAfterPreview
            item={focused}
            busy={busy}
            onCutout={() => runJob.mutate({ action: 'cutout', itemIds: [focused.id] })}
            onRetouch={() => runJob.mutate({ action: 'retouch', itemIds: [focused.id] })}
            onRevert={() => revert.mutate(focused.id)}
          />
        ) : null}

        <FilterChips
          label={t('ownerMenu.studio.filterLabel')}
          value={filter}
          onChange={setFilter}
          items={[
            { id: 'all', label: t('ownerMenu.studio.filterAll', { count: counts.all }) },
            {
              id: 'needs_cutout',
              label: t('ownerMenu.studio.filterRaw', { count: counts.needsCutout }),
            },
            { id: 'cleaned', label: t('ownerMenu.studio.filterClean', { count: counts.cleaned }) },
            {
              id: 'missing',
              label: t('ownerMenu.studio.filterMissing', { count: counts.missing }),
            },
          ]}
        />

        {missingPhotoIds.length > 0 ? (
          <View
            style={[styles.sampleBox, { borderColor: theme.line, backgroundColor: theme.white }]}
          >
            <SwitchRow
              label={t('ownerMenu.studio.sampleToggle')}
              hint={t('ownerMenu.studio.sampleHint')}
              value={enableSamples}
              onChange={setEnableSamples}
            />
            {enableSamples ? (
              <View style={styles.sampleAction}>
                <Button
                  label={t('ownerMenu.studio.createSamples', { count: missingPhotoIds.length })}
                  tone="secondary"
                  size="md"
                  disabled={busy}
                  onPress={() => runJob.mutate({ action: 'sample', itemIds: missingPhotoIds })}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.list}>
          {visibleDishes.map((item) => (
            <StudioDishRow
              key={item.id}
              item={item}
              sectionName={sectionNames.get(item.categoryId) ?? ''}
              selected={focused?.id === item.id}
              busy={busy}
              onSelect={() => setSelectedId(item.id)}
              onQuickAction={() => handleRowQuickAction(item)}
            />
          ))}
          {visibleDishes.length === 0 ? (
            <Text variant="caption" style={[styles.empty, { color: theme.muted }]}>
              {t('ownerMenu.studio.emptyFilter')}
            </Text>
          ) : null}
        </View>
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[3] },
  topBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[3],
    padding: tokens.space[3],
    borderRadius: 10,
    borderWidth: 1,
  },
  topCopy: { flex: 1, minWidth: 180, gap: 2 },
  sampleBox: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[2],
    gap: tokens.space[2],
  },
  sampleAction: { paddingBottom: tokens.space[2] },
  list: { gap: tokens.space[2] },
  empty: { textAlign: 'center', paddingVertical: tokens.space[5], fontFamily: fontFamily.regular },
});
