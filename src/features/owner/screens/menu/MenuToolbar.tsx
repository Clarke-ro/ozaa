import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  ArrowDownUp,
  CircleCheck,
  CircleOff,
  Layers,
  ListOrdered,
  Percent,
} from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { RowMenu, SearchBox } from '../../kit';

/**
 * The Menu page's tools in its header (Clarke, 1 Dec 2026): a search box with a ⋮ menu beside it
 * for the rarer jobs (manage sections, reorder dishes, add-on groups, change prices, mark
 * everything listed sold out or back on). Which section shows is picked in the chips over the grid.
 */
export function MenuToolbar({
  query,
  onQuery,
  busy,
  onSections,
  onReorder,
  onAllOff,
  onAllOn,
  onPrices,
  onLibrary,
}: {
  query: string;
  onQuery: (next: string) => void;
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
    <View style={styles.row}>
      <SearchBox value={query} onChange={onQuery} label={t('ownerMenu.search')} fixed />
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
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
});
