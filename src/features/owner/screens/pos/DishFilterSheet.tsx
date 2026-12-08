import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuItem } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { Chips, ModalSheet, SwitchRow } from '../../kit';
import type { DishFilter } from '../../pos/dishFilter';
import { NO_FILTER } from '../../pos/dishFilter';

type Dietary = MenuItem['dietary'][number];

// The contract's dietary tags (Dietary), in the order the guest menu shows them.
const TAGS: readonly Dietary[] = ['vegetarian', 'vegan', 'gluten_free', 'halal', 'spicy'];

/**
 * Filter on the register (Register v2): only dishes in stock, and dietary tags. It changes the
 * dishes as staff tap; "Show N dishes" closes it and Clear turns everything off.
 */
export function DishFilterSheet({
  value,
  shown,
  onChange,
  onClose,
}: {
  value: DishFilter;
  /** How many dishes the filter leaves, for the button. */
  shown: number;
  onChange: (next: DishFilter) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <ModalSheet
      visible
      onClose={onClose}
      maxWidth={480}
      title={t('ownerPos.filter')}
      footer={
        <View style={styles.foot}>
          <Button
            tone="secondary"
            label={t('ownerPos.filterClear')}
            onPress={() => onChange(NO_FILTER)}
            style={styles.flex}
          />
          <Button
            label={t('ownerPos.filterShow', { count: shown })}
            onPress={onClose}
            style={styles.flex}
          />
        </View>
      }
    >
      <SwitchRow
        label={t('ownerPos.inStockOnly')}
        hint={t('ownerPos.inStockHint')}
        value={value.inStock}
        onChange={(inStock) => onChange({ ...value, inStock })}
      />
      <View style={styles.group}>
        <Text variant="body-strong">{t('ownerPos.dietaryTitle')}</Text>
        <Chips<Dietary>
          label={t('ownerPos.dietaryTitle')}
          options={TAGS.map((tag) => ({ id: tag, label: t(`dietary.${tag}`) }))}
          selected={value.dietary}
          onChange={(dietary) => onChange({ ...value, dietary })}
        />
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  foot: { flex: 1, flexDirection: 'row', gap: tokens.space[2] },
  flex: { flex: 1 },
  group: { gap: tokens.space[3] },
});
