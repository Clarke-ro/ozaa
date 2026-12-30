import { useTranslation } from 'react-i18next';
import { CircleCheck, CircleOff, Layers, ListOrdered, Percent } from 'lucide-react-native';
// Icons only Menu uses come from their own files, so they load with this screen and not in the
// icon bundle every guest downloads (e2e/js-budget.spec.ts).
import Aperture from 'lucide-react-native/icons/aperture';
import ArrowDownUp from 'lucide-react-native/icons/arrow-down-up';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import LayoutTemplate from 'lucide-react-native/icons/layout-template';
import MenuIcon from 'lucide-react-native/icons/menu';
import Printer from 'lucide-react-native/icons/printer';
import Upload from 'lucide-react-native/icons/upload';
import { RowMenu } from '../../kit';

/**
 * The Menu page's ☰ menu for the rarer jobs (import menu, starter templates, site preview,
 * Photo Studio, print PDF menu, manage sections, reorder dishes, add-on groups, change prices,
 * mark everything shown sold out or back on, and unpublish the menu while it is published).
 * It is the last thing on the header row (Clarke, 9 Dec 2026).
 */
export function MenuToolbar({
  busy,
  onImport,
  onTemplates,
  onPreview,
  onPhotoStudio,
  onPrintMenu,
  onSections,
  onReorder,
  onAllOff,
  onAllOn,
  onPrices,
  onLibrary,
  onUnpublish,
}: {
  busy: boolean;
  onImport: () => void;
  onTemplates: () => void;
  onPreview?: () => void;
  onPhotoStudio: () => void;
  /** Web only when the menu has dishes: opens the printable PDF menu sheet. */
  onPrintMenu?: () => void;
  onSections: () => void;
  /** Opens the sheet to drag dishes into order (the grid can't be dragged). */
  onReorder: () => void;
  onAllOff: () => void;
  onAllOn: () => void;
  onPrices: () => void;
  onLibrary: () => void;
  /** Only while the menu is published: asks before taking it off line. */
  onUnpublish?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <RowMenu
      label={t('ownerMenu.moreActions')}
      icon={MenuIcon}
      header
      actions={[
        { label: t('ownerMenu.import.button'), icon: Upload, onPress: onImport },
        { label: t('ownerMenu.templates.action'), icon: LayoutTemplate, onPress: onTemplates },
        ...(onPreview
          ? [{ label: t('ownerMenu.previewSite'), icon: Eye, onPress: onPreview }]
          : []),
        { label: t('ownerMenu.studio.button'), icon: Aperture, onPress: onPhotoStudio },
        ...(onPrintMenu
          ? [{ label: t('ownerMenu.print.button'), icon: Printer, onPress: onPrintMenu }]
          : []),
        { label: t('ownerMenu.sections'), icon: ListOrdered, onPress: onSections },
        { label: t('ownerMenu.grid.reorder'), icon: ArrowDownUp, onPress: onReorder },
        { label: t('ownerMenu.library.action'), icon: Layers, onPress: onLibrary },
        { label: t('ownerMenu.prices.action'), icon: Percent, onPress: onPrices, disabled: busy },
        { label: t('ownerMenu.allOffShort'), icon: CircleOff, onPress: onAllOff, disabled: busy },
        { label: t('ownerMenu.allOnShort'), icon: CircleCheck, onPress: onAllOn, disabled: busy },
        ...(onUnpublish
          ? [
              {
                label: t('ownerMenu.unpublish'),
                icon: EyeOff,
                onPress: onUnpublish,
                destructive: true,
              },
            ]
          : []),
      ]}
    />
  );
}
