import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuCategory, MenuItem } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { FilterChips } from '@/ui/FilterChips';
import { ModalSheet } from '../../kit';
import { DragList } from '../../kit/DragList';

/**
 * Drag a section's dishes into the order guests should see (Menu ⋮ > Reorder dishes). The grid of
 * cards can't be dragged, so this sheet does it, with chips to switch section. Saves as soon as
 * you drop.
 */
export function ReorderSheet({
  sections,
  dishes,
  start,
  onOrder,
  onClose,
}: {
  sections: MenuCategory[];
  dishes: MenuItem[];
  /** The section to open on: the chip picked on the page, else the first. */
  start: string;
  onOrder: (sectionDishes: MenuItem[], orderedIds: string[]) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState(
    sections.some((s) => s.id === start) ? start : (sections[0]?.id ?? ''),
  );
  const section = sections.find((s) => s.id === picked);
  const inSection = dishes.filter((d) => d.categoryId === picked);
  return (
    <ModalSheet
      visible
      onClose={onClose}
      title={t('ownerMenu.live.reorderTitle', { name: section?.name.en ?? '' })}
      subtitle={t('ownerMenu.live.reorderLead')}
    >
      <View style={styles.stack}>
        <FilterChips<string>
          label={t('ownerMenu.sections')}
          value={picked}
          onChange={setPicked}
          items={sections.map((s) => ({ id: s.id, label: s.name.en }))}
        />
        <DragList
          key={picked}
          items={inSection.map((dish) => ({ key: dish.id, label: dish.name.en }))}
          onOrder={(ids) => onOrder(inSection, ids)}
        />
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[4] },
});
