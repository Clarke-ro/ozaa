import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MenuCategory } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { useOwnerSession } from '@/features/session';
import { Button } from '@/ui/Button';
import { ConfirmDialog, ModalSheet } from '../../kit';
import { RecipeSection } from '../stock/RecipeSection';
import { DishBody } from './DishBody';
import { useMenuDesk } from './useMenuDesk';

/**
 * Adding or editing a dish from Menu without leaving it (Clarke, 9 Dec 2026): a drawer from the
 * right on wide screens, a sheet pulled up from the bottom on phones, with the grid still behind
 * it. `dishId` is "new" to add one. The dish page (/owner/menu/dish/…) still works for links.
 */
export function DishDrawer({
  venueId,
  dishId,
  onClose,
}: {
  venueId: string;
  dishId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const desk = useMenuDesk(venueId);
  const role = useOwnerSession((state) => state.role);
  const recipes = role === 'owner' || role === 'manager';
  const [deleting, setDeleting] = useState(false);
  const [addingIngredient, setAddingIngredient] = useState(false);
  const fresh = dishId === 'new';
  const item = fresh ? null : (desk.menu.data?.items.find((i) => i.id === dishId) ?? null);
  const sections: MenuCategory[] = [...desk.sectionsOf('food'), ...desk.sectionsOf('drinks')];
  const section = sections.find((s) => s.id === item?.categoryId);
  const done = () => {
    void desk.refresh();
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
          : undefined
      }
    >
      {fresh || item ? (
        <DishBody
          key={item?.id ?? 'new'}
          item={item}
          sections={sections}
          defaultSectionId={sections[0]?.id ?? ''}
          venueId={venueId}
          currency={desk.currency}
          library={desk.menu.data?.modifierGroups ?? []}
          timeZone={desk.timeZone}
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
