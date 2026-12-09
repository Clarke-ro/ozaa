import { useTranslation } from 'react-i18next';
import {
  ArrowDownUp,
  CircleCheck,
  CircleOff,
  Layers,
  ListOrdered,
  Percent,
} from 'lucide-react-native';
import { RowMenu } from '../../kit';

/**
 * The Menu page's ⋮ menu for the rarer jobs (manage sections, reorder dishes, add-on groups,
 * change prices, mark everything shown sold out or back on). It sits last on the header row,
 * after the venue pill (Clarke, 9 Dec 2026); the search box stays before Add dish.
 */
export function MenuToolbar({
  busy,
  onSections,
  onReorder,
  onAllOff,
  onAllOn,
  onPrices,
  onLibrary,
}: {
  busy: boolean;
  onSections: () => void;
  /** Opens the sheet to drag dishes into order (the grid can't be dragged). */
  onReorder: () => void;
  onAllOff: () => void;
  onAllOn: () => void;
  onPrices: () => void;
  onLibrary: () => void;
}) {
  const { t } = useTranslation();
  return (
    <RowMenu
      label={t('ownerMenu.moreActions')}
      actions={[
        { label: t('ownerMenu.sections'), icon: ListOrdered, onPress: onSections },
        { label: t('ownerMenu.grid.reorder'), icon: ArrowDownUp, onPress: onReorder },
        { label: t('ownerMenu.library.action'), icon: Layers, onPress: onLibrary },
        { label: t('ownerMenu.prices.action'), icon: Percent, onPress: onPrices, disabled: busy },
        { label: t('ownerMenu.allOffShort'), icon: CircleOff, onPress: onAllOff, disabled: busy },
        { label: t('ownerMenu.allOnShort'), icon: CircleCheck, onPress: onAllOn, disabled: busy },
      ]}
    />
  );
}
