import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { defaultLayoutForPreset, type MenuCardLayout } from '@/features/menu';
import type { FullMenuStyle } from '@/lib/menuStyle';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { Segmented, TitledSection } from '../../kit';
import { FieldLabel } from './FieldLabel';
import { PresetPicker } from './PresetPicker';

type Sort = FullMenuStyle['itemSort'];
const SORTS: Sort[] = ['manual', 'popular_first', 'name'];

/**
 * Menu template picker, List/Grid card layout, dish ordering, and printable PDF menu trigger.
 * Each template is mobile-first across both Website Menu and Table Menu.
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
  const theme = useTheme();
  return (
    <TitledSection title={t('ownerBranding.menuTitle')} cardStyle={styles.card}>
      <View style={styles.block}>
        <FieldLabel>{t('ownerBranding.design.title')}</FieldLabel>
        <Text variant="caption" style={{ color: theme.muted }}>
          {t('ownerBranding.design.subtitle')}
        </Text>
        <PresetPicker
          value={style.preset}
          onChange={(preset) =>
            onChange({ ...style, preset, layout: defaultLayoutForPreset(preset) })
          }
        />
      </View>
      <View style={styles.block}>
        <FieldLabel>{t('ownerBranding.layoutTitle')}</FieldLabel>
        <Segmented<MenuCardLayout>
          equal
          label={t('ownerBranding.layoutTitle')}
          value={style.layout}
          onChange={(layout) => onChange({ ...style, layout })}
          options={[
            { id: 'list', label: t('ownerBranding.layoutList') },
            { id: 'grid', label: t('ownerBranding.layoutGrid') },
          ]}
        />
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
