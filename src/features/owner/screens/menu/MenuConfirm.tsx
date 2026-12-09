import { useTranslation } from 'react-i18next';
import type { MenuCategory, MenuItem } from '@/lib/api/types';
import { ConfirmDialog } from '../../kit';

/** What Menu asks before doing: delete a section, mark the shown dishes sold out, or unpublish. */
export type MenuPending =
  | { kind: 'section'; section: MenuCategory }
  | { kind: 'soldOut'; items: MenuItem[] }
  | { kind: 'unpublish' };

/** Menu's one confirm dialog, worded for what is about to happen. */
export function MenuConfirm({
  pending,
  dishCount,
  onConfirm,
  onCancel,
}: {
  pending: MenuPending | null;
  /** How many dishes a section has, for "delete it and its 3 dishes". */
  dishCount: (sectionId: string) => number;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const words = (() => {
    switch (pending?.kind) {
      case 'section':
        return {
          title: t('ownerMenu.confirmDeleteTitle'),
          message: t('ownerMenu.confirmDeleteSection', {
            name: pending.section.name.en,
            count: dishCount(pending.section.id),
          }),
          confirm: t('ownerMenu.delete'),
        };
      case 'soldOut':
        return {
          title: t('ownerMenu.confirmSoldOutTitle', { count: pending.items.length }),
          message: t('ownerMenu.confirmSoldOutBody'),
          confirm: t('ownerMenu.allOff'),
        };
      case 'unpublish':
        return {
          title: t('ownerMenu.confirmUnpublishTitle'),
          message: t('ownerMenu.confirmUnpublishBody'),
          confirm: t('ownerMenu.unpublish'),
        };
      default:
        return { title: '', message: '', confirm: '' };
    }
  })();
  return (
    <ConfirmDialog
      visible={pending !== null}
      destructive
      title={words.title}
      message={words.message}
      confirmLabel={words.confirm}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
