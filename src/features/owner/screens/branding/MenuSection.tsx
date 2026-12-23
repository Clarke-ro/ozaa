import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { FullMenuStyle } from '@/lib/menuStyle';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Segmented, TitledSection } from '../../kit';
import { FieldLabel } from './FieldLabel';
import { PresetPicker } from './PresetPicker';

type Sort = FullMenuStyle['itemSort'];
type Layout = FullMenuStyle['layout'];
// The canvas offers these three. The price orders stay valid in the contract; a venue that
// already uses one keeps it until the owner picks another here.
const SORTS: Sort[] = ['manual', 'popular_first', 'name'];

/**
 * The menu design, dish order in each section, and (for Studio plate) whether the menu opens as a
 * list or a grid. The other designs set list or grid themselves, so that choice is hidden.
 */
export function MenuSection({
  style,
  onChange,
  onPrint,
}: {
  style: FullMenuStyle;
  onChange: (next: FullMenuStyle) => void;
  /** Web only when the venue has dishes: opens the printable PDF menu sheet. */
  onPrint?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <TitledSection title={t('ownerBranding.menuTitle')} cardStyle={styles.card}>
      <View style={styles.block}>
        <FieldLabel>{t('ownerBranding.design.title')}</FieldLabel>
        <PresetPicker value={style.preset} onChange={(preset) => onChange({ ...style, preset })} />
      </View>
      <View style={styles.block}>
        <FieldLabel>{t('ownerBranding.dishOrder')}</FieldLabel>
        <Segmented<Sort>
          equal
          label={t('ownerBranding.dishOrder')}
          value={style.itemSort}
          onChange={(itemSort) => onChange({ ...style, itemSort })}
          options={SORTS.map((id) => ({ id, label: t(`ownerBranding.sortShort.${id}`) }))}
        />
      </View>
      {style.preset === 'studio_plate' ? (
        <View style={styles.block}>
          <FieldLabel>{t('ownerBranding.layout')}</FieldLabel>
          <Segmented<Layout>
            equal
            label={t('ownerBranding.layout')}
            value={style.layout}
            onChange={(layout) => onChange({ ...style, layout })}
            options={[
              { id: 'list', label: t('ownerBranding.menuStyle.list') },
              { id: 'grid', label: t('ownerBranding.menuStyle.grid') },
            ]}
          />
        </View>
      ) : null}
      {onPrint ? (
        <View style={styles.printRow}>
          <Button label={t('ownerMenu.print.button')} tone="secondary" onPress={onPrint} />
        </View>
      ) : null}
    </TitledSection>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, gap: tokens.space[5] },
  block: { gap: tokens.space[2] },
  printRow: { alignItems: 'flex-start' },
});
