import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuCategory } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { useTheme } from '@/ui/theme';
import { ConfirmDialog, ModalSheet } from '../../kit';
import { RecipeSection } from '../stock/RecipeSection';
import { DishBody } from './DishBody';
import { removeQueuedPhoto, type UploadedDishPhoto } from './dishPhotoQueue';
import { useMenuDesk } from './useMenuDesk';

/**
 * Adding or editing a dish from Menu without leaving it (Clarke, 9 Dec 2026): a drawer from the
 * right on wide screens, a sheet pulled up from the bottom on phones, with the grid still behind
 * it. `dishId` is "new" to add one; when `photoQueue` has 1 or many food photos, each photo
 * loads directly into the same dish form without duplicating configuration code.
 */
export function DishDrawer({
  venueId,
  dishId,
  photoQueue = [],
  onPhotoQueueChange,
  onClose,
}: {
  venueId: string;
  dishId: string;
  photoQueue?: UploadedDishPhoto[];
  onPhotoQueueChange?: (next: UploadedDishPhoto[]) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const desk = useMenuDesk(venueId);
  const role = useOwnerSession((state) => state.role);
  const recipes = role === 'owner' || role === 'manager';
  const [deleting, setDeleting] = useState(false);
  const [addingIngredient, setAddingIngredient] = useState(false);
  const [queueIndex, setQueueIndex] = useState(0);

  const fresh = dishId === 'new';
  const item = fresh ? null : (desk.menu.data?.items.find((i) => i.id === dishId) ?? null);
  const sections: MenuCategory[] = [...desk.sectionsOf('food'), ...desk.sectionsOf('drinks')];
  const section = sections.find((s) => s.id === item?.categoryId);

  const safeIndex = photoQueue.length > 0 ? Math.min(queueIndex, photoQueue.length - 1) : 0;
  const activePhoto = fresh ? (photoQueue[safeIndex] ?? null) : null;
  const isBulkQueue = fresh && photoQueue.length > 1;

  const advanceQueue = () => {
    const { queue, nextIndex } = removeQueuedPhoto(photoQueue, safeIndex);
    setQueueIndex(nextIndex);
    onPhotoQueueChange?.(queue);
    if (queue.length === 0) onClose();
  };

  const done = () => {
    void desk.refresh();
    if (fresh && photoQueue.length > 0) {
      advanceQueue();
      return;
    }
    onClose();
  };

  return (
    <ModalSheet
      visible
      drawer
      onClose={onClose}
      title={item ? item.name.en : t('ownerMenu.addDish')}
      subtitle={
        item
          ? [section?.name.en, formatMoney(pesewas(item.pricePesewas), desk.currency)]
              .filter(Boolean)
              .join(' · ')
          : isBulkQueue
            ? t('ownerMenu.photoQueueCount', { current: safeIndex + 1, total: photoQueue.length })
            : undefined
      }
    >
      {isBulkQueue ? (
        <View style={[styles.queueBox, { borderColor: theme.line, backgroundColor: theme.wash }]}>
          <View style={styles.queueHead}>
            <Text variant="caption" style={{ color: theme.muted }}>
              {t('ownerMenu.photoQueueHint')}
            </Text>
            <Button
              label={t('ownerMenu.skipPhoto')}
              tone="ghost"
              size="md"
              onPress={advanceQueue}
            />
          </View>
          <View style={styles.thumbs}>
            {photoQueue.map((photo, idx) => {
              const selected = idx === safeIndex;
              return (
                <Pressable
                  key={photo.mediaId}
                  accessibilityRole="button"
                  accessibilityLabel={t('ownerMenu.photoQueuePick', { number: idx + 1 })}
                  onPress={() => setQueueIndex(idx)}
                  style={[
                    styles.thumb,
                    {
                      borderColor: selected ? theme.fill : theme.line,
                      borderWidth: selected ? 2 : 1,
                    },
                  ]}
                >
                  <VenueImage
                    url={photo.previewUrl}
                    alt={photo.suggestedName || `Photo ${idx + 1}`}
                    style={StyleSheet.absoluteFill}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {fresh || item ? (
        <DishBody
          key={item?.id ?? activePhoto?.mediaId ?? 'new'}
          item={item}
          initialPhoto={
            activePhoto
              ? {
                  mediaId: activePhoto.mediaId,
                  url: activePhoto.previewUrl,
                  suggestedName: activePhoto.suggestedName,
                }
              : null
          }
          sections={sections}
          defaultSectionId={sections[0]?.id ?? ''}
          venueId={venueId}
          currency={desk.currency}
          library={desk.menu.data?.modifierGroups ?? []}
          timeZone={desk.timeZone}
          saveLabel={isBulkQueue ? t('ownerMenu.saveAndNext') : undefined}
          onDone={done}
          onCancel={onClose}
          onDelete={item ? () => setDeleting(true) : undefined}
          recipe={
            recipes && item ? (
              <>
                <Button
                  label={`+ ${t('ownerStock.recipe.add')}`}
                  tone="secondary"
                  size="md"
                  onPress={() => setAddingIngredient(true)}
                />
                <RecipeSection
                  venueId={venueId}
                  menuItemId={item.id}
                  adding={addingIngredient}
                  onAddingDone={() => setAddingIngredient(false)}
                />
              </>
            ) : null
          }
        />
      ) : null}
      <ConfirmDialog
        visible={deleting && item != null}
        destructive
        title={t('ownerMenu.confirmDeleteTitle')}
        message={t('ownerMenu.confirmDeleteDish', { name: item?.name.en ?? '' })}
        confirmLabel={t('ownerMenu.delete')}
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          if (item) desk.removeItem.mutate(item.id, { onSuccess: onClose });
          setDeleting(false);
        }}
      />
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  queueBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: tokens.space[3],
    marginBottom: tokens.space[3],
    gap: tokens.space[2],
  },
  queueHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
  thumbs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space[2],
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    overflow: 'hidden',
  },
});
