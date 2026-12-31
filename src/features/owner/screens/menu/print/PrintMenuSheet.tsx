import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuCategory, MenuDesignPreset, MenuItem } from '@/lib/api/types';
import { env } from '@/lib/env';
import type { FullMenuStyle } from '@/lib/menuStyle';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { menuLink } from '../../../desk/menuLink';
import { ModalSheet, Segmented, SwitchRow, toast } from '../../../kit';
import { FieldLabel } from '../../branding/FieldLabel';
import { PresetPicker } from '../../branding/PresetPicker';
import {
  buildPrintSections,
  defaultShowPhotos,
  menuPrintHtml,
  type PrintPaper,
} from './menuPrintHtml';
import { openPrintMenu, resolvePrintPhoto } from './printWindow';

/**
 * 1-click printable table menu (Save as PDF or paper print) matching the venue's chosen menu
 * design and carrying its public QR code. Web-only; hidden on native phones.
 */
export function PrintMenuSheet({
  venueName,
  tagline,
  slug,
  accentColor,
  currency,
  menuStyle,
  categories,
  dishes,
  onClose,
}: {
  venueName: string;
  tagline?: string;
  slug: string;
  accentColor: string | null;
  currency: string;
  menuStyle: FullMenuStyle;
  categories: readonly MenuCategory[];
  dishes: readonly MenuItem[];
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [preset, setPreset] = useState<MenuDesignPreset>(menuStyle.preset);
  const [paper, setPaper] = useState<PrintPaper>('A4');
  const [showPhotos, setShowPhotos] = useState<boolean>(() => defaultShowPhotos(menuStyle.preset));
  const [photoTouched, setPhotoTouched] = useState(false);
  const [includeQr, setIncludeQr] = useState(true);

  const sections = buildPrintSections(categories, dishes, menuStyle.itemSort, currency, {
    fromLabel: (price) => t('ownerMenu.print.fromPrice', { price }),
    resolvePhoto: resolvePrintPhoto,
  });
  const dishCount = sections.reduce((sum, s) => sum + s.items.length, 0);

  const pickPreset = (next: MenuDesignPreset) => {
    setPreset(next);
    if (!photoTouched) setShowPhotos(defaultShowPhotos(next));
  };

  const handlePrint = () => {
    const qrUrl = includeQr ? menuLink(env.EXPO_PUBLIC_SITE_URL, slug) : null;
    const html = menuPrintHtml({
      venueName,
      tagline,
      accentColor,
      preset,
      paper,
      showPhotos,
      qrUrl,
      sections,
      labels: {
        popular: t('menu.popular'),
        scanToOrder: t('ownerTables.scanToOrder'),
        poweredBy: t('ownerMenu.print.footer'),
      },
    });
    const ok = openPrintMenu(html);
    if (!ok) {
      toast.error(t('ownerTables.popupBlocked'));
      return;
    }
    toast.success(t('ownerTables.pdfHint'));
    onClose();
  };

  return (
    <ModalSheet
      visible
      onClose={onClose}
      title={t('ownerMenu.print.title')}
      subtitle={t('ownerMenu.print.subtitle')}
      maxWidth={560}
      footer={
        <View style={styles.footer}>
          <Text variant="caption" style={{ color: theme.muted }}>
            {dishCount > 0
              ? t('ownerMenu.print.summary', {
                  sections: sections.length,
                  dishes: dishCount,
                  paper,
                })
              : t('ownerMenu.print.empty')}
          </Text>
          <Button
            label={t('ownerMenu.print.action')}
            disabled={dishCount === 0}
            onPress={handlePrint}
          />
        </View>
      }
    >
      <View style={styles.body}>
        <View style={styles.block}>
          <FieldLabel>{t('ownerBranding.design.title')}</FieldLabel>
          <PresetPicker compact value={preset} onChange={pickPreset} />
        </View>

        <View style={styles.block}>
          <FieldLabel>{t('ownerMenu.print.paper')}</FieldLabel>
          <Segmented<PrintPaper>
            equal
            label={t('ownerMenu.print.paper')}
            value={paper}
            onChange={setPaper}
            options={[
              { id: 'A4', label: t('ownerMenu.print.a4') },
              { id: 'A5', label: t('ownerMenu.print.a5') },
            ]}
          />
        </View>

        <View
          style={[styles.switches, { borderColor: theme.line, backgroundColor: theme.surface }]}
        >
          <SwitchRow
            label={t('ownerMenu.print.showPhotos')}
            hint={t('ownerMenu.print.showPhotosHint')}
            value={showPhotos}
            onChange={(next) => {
              setPhotoTouched(true);
              setShowPhotos(next);
            }}
          />
          <View style={[styles.divider, { backgroundColor: theme.line }]} />
          <SwitchRow
            label={t('ownerMenu.print.includeQr')}
            hint={t('ownerMenu.print.includeQrHint')}
            value={includeQr}
            onChange={setIncludeQr}
          />
        </View>
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: tokens.space[5] },
  block: { gap: tokens.space[2] },
  switches: {
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    overflow: 'hidden',
  },
  divider: { height: StyleSheet.hairlineWidth },
  footer: { flex: 1, gap: tokens.space[2] },
});
