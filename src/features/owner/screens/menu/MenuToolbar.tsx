import { useTranslation } from 'react-i18next';
import { ListOrdered } from 'lucide-react-native';
// Icons only Menu uses come from their own files, so they load with this screen and not in the
// icon bundle every guest downloads (e2e/js-budget.spec.ts).
import ArrowDownUp from 'lucide-react-native/icons/arrow-down-up';
import MenuIcon from 'lucide-react-native/icons/menu';
import Printer from 'lucide-react-native/icons/printer';
import Store from 'lucide-react-native/icons/store';
import { RowMenu } from '../../kit';

/**
 * Compact ☰ overflow menu shown on narrow/mobile screens (where the desktop right-hand studio dock
 * is hidden): keeps Sections, Reorder dishes, Brand & design, and Print PDF menu.
 */
export function MenuToolbar({
  onPrintMenu,
  onSections,
  onReorder,
  onBranding,
}: {
  /** Web only when the menu has dishes: opens the printable PDF menu sheet. */
  onPrintMenu?: () => void;
  onSections: () => void;
  onReorder: () => void;
  onBranding?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <RowMenu
      label={t('ownerMenu.moreActions')}
      icon={MenuIcon}
      header
      actions={[
        { label: t('ownerMenu.sections'), icon: ListOrdered, onPress: onSections },
        { label: t('ownerMenu.grid.reorder'), icon: ArrowDownUp, onPress: onReorder },
        ...(onBranding
          ? [{ label: t('ownerMenu.studioBar.brand'), icon: Store, onPress: onBranding }]
          : []),
        ...(onPrintMenu
          ? [{ label: t('ownerMenu.print.button'), icon: Printer, onPress: onPrintMenu }]
          : []),
      ]}
    />
  );
}
