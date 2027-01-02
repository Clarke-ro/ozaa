import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Boxes } from 'lucide-react-native';
import { useOwnerSession } from '@/features/session';
import { api } from '@/lib/api';
import { toMessageKey } from '@/lib/api/errors';
import type { Ingredient } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import {
  ConfirmDialog,
  EmptyCard,
  FilterChipBar,
  HeaderAdd,
  SearchBox,
  cardStyle,
  toast,
} from '../../kit';
import { ChangeStockSheet } from './ChangeStockSheet';
import { IngredientRow } from './IngredientRow';
import { IngredientSheet } from './IngredientSheet';

type Tab = 'all' | 'low' | 'out';

/**
 * Stock (Phase 8, canvas Stock page): every ingredient with what is on hand, its low level,
 * the dishes that use it and its status. Owners and managers add, edit and delete ingredients
 * and record any change; the kitchen records waste and counts.
 */
export function StockScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { wide } = useOwnerLayout();
  const client = useQueryClient();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const role = useOwnerSession((state) => state.role) ?? 'kitchen';
  const desk = role === 'owner' || role === 'manager';
  const [tab, setTab] = useState<Tab>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Ingredient | null | undefined>(undefined);
  const [changing, setChanging] = useState<Ingredient | null>(null);
  const [deleting, setDeleting] = useState<Ingredient | null>(null);
  const list = useQuery({
    queryKey: ownerKeys.stock(venueId),
    queryFn: () => api.ownerListIngredients(venueId),
    enabled: Boolean(venueId),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.ownerDeleteIngredient(venueId, id),
    onSuccess: () => {
      setDeleting(null);
      toast.success(t('ownerKit.saved'));
      void client.invalidateQueries({ queryKey: ownerKeys.stock(venueId) });
    },
    onError: (error) => toast.error(t(toMessageKey(error))),
  });

  const all = list.data?.items ?? [];
  const needle = search.trim().toLowerCase();
  const shown = all.filter(
    (i) => (tab === 'all' || i.level === tab) && (!needle || i.name.toLowerCase().includes(needle)),
  );

  return (
    <OwnerPage
      title={t('owner.stock')}
      width="wide"
      tools={<SearchBox value={search} onChange={setSearch} label={t('ownerStock.search')} fixed />}
      action={
        desk ? (
          <HeaderAdd label={t('ownerStock.add')} onPress={() => setEditing(null)} />
        ) : undefined
      }
      tabs={
        <FilterChipBar<Tab>
          label={t('ownerStock.tabs.label')}
          value={tab}
          onChange={setTab}
          options={(['all', 'low', 'out'] as const).map((id) => ({
            id,
            label: t(`ownerStock.tabs.${id}`),
          }))}
        />
      }
    >
      <DeskWait loading={list.isPending} error={list.isError} onRetry={() => void list.refetch()}>
        {all.length === 0 ? (
          <EmptyCard
            icon={Boxes}
            title={t('ownerStock.empty')}
            description={t('ownerStock.emptyBody')}
          />
        ) : shown.length === 0 ? (
          <EmptyCard
            icon={Boxes}
            title={t('ownerStock.noneHere')}
            description={t('ownerStock.noneHereBody')}
          />
        ) : (
          <View style={[cardStyle(theme), styles.card]}>
            {wide ? (
              <View style={[styles.head, { borderBottomColor: theme.line }]}>
                {(['name', 'onHand', 'lowAt', 'usedIn', 'level'] as const).map((k) => (
                  <Text
                    key={k}
                    variant="caption"
                    style={[
                      styles[k === 'name' ? 'name' : k === 'usedIn' ? 'used' : 'col'],
                      { color: theme.muted },
                    ]}
                  >
                    {t(`ownerStock.head.${k}`)}
                  </Text>
                ))}
                <View style={styles.actions} />
              </View>
            ) : null}
            {shown.map((item, i) => (
              <IngredientRow
                key={item.id}
                item={item}
                wide={wide}
                first={i === 0}
                canEdit={desk}
                onChange={() => setChanging(item)}
                onEdit={() => setEditing(item)}
                onDelete={() => setDeleting(item)}
              />
            ))}
          </View>
        )}
        <Text variant="caption" style={{ color: theme.muted }}>
          {t('ownerStock.footnote')}
        </Text>
      </DeskWait>
      {editing !== undefined ? (
        <IngredientSheet venueId={venueId} item={editing} onClose={() => setEditing(undefined)} />
      ) : null}
      {changing ? (
        <ChangeStockSheet
          venueId={venueId}
          item={changing}
          kinds={desk ? ['delivery', 'waste', 'count'] : ['waste', 'count']}
          onClose={() => setChanging(null)}
        />
      ) : null}
      <ConfirmDialog
        visible={deleting !== null}
        destructive
        loading={remove.isPending}
        title={t('ownerStock.confirmDelete', { name: deleting?.name ?? '' })}
        message={t('ownerStock.confirmDeleteBody')}
        confirmLabel={t('ownerStock.delete')}
        onConfirm={() => {
          if (deleting) remove.mutate(deleting.id);
        }}
        onCancel={() => setDeleting(null)}
      />
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  head: {
    flexDirection: 'row',
    gap: tokens.space[4],
    paddingHorizontal: tokens.space[5],
    paddingVertical: tokens.space[3],
    borderBottomWidth: 1,
  },
  name: { flex: 2 },
  col: { flex: 1.1 },
  used: { flex: 1.6 },
  // Lines the header up with the Change stock button and ⋮ in each row.
  actions: { width: 196 },
});
