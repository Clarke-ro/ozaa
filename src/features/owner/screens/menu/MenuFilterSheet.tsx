import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuItem } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Chips, ModalSheet } from '../../kit';
import { DISH_FILTERS, filterCounts, type DishFilter } from './deskFilter';

/**
 * The Filter button's sheet on Menu: which dishes the grid shows (all, on the menu, sold out,
 * Popular, no photo), each with how many there are. It changes the grid as you tap; the button
 * closes it.
 */
export function MenuFilterSheet({
  dishes,
  value,
  shown,
  onChange,
  onClose,
}: {
  dishes: MenuItem[];
  value: DishFilter;
  /** How many dishes the grid shows with this filter, for the button. */
  shown: number;
  onChange: (next: DishFilter) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const counts = filterCounts(dishes);
  return (
    <ModalSheet visible onClose={onClose} title={t('ownerMenu.grid.filterTitle')}>
      <View style={styles.stack}>
        <Chips<DishFilter>
          single
          label={t('ownerMenu.grid.filterTitle')}
          selected={[value]}
          onChange={(next) => onChange(next[0] ?? 'all')}
          options={DISH_FILTERS.map((id) => ({
            id,
            label: `${t(`ownerMenu.filter.${id}`)} · ${counts[id]}`,
          }))}
        />
        <Button label={t('ownerMenu.grid.show', { count: shown })} onPress={onClose} />
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[5] },
});
