import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuCategory, MenuItem, ModifierGroup } from '@/lib/api/types';
import { Button } from '@/ui/Button';
import { useTheme } from '@/ui/theme';
import { DishForm } from './DishForm';

/**
 * A dish's form with Delete, Cancel and Save under it, shared by the dish page and the drawer on
 * Menu (Clarke, 9 Dec 2026). The Stock recipe, when given, sits above the buttons.
 */
export function DishBody({
  onCancel,
  onDelete,
  recipe,
  saveLabel,
  ...props
}: {
  /** The Stock recipe, shown above Save once the dish exists. */
  recipe: ReactNode;
  item: MenuItem | null;
  initialPhoto?: { mediaId: string; url: string; suggestedName?: string } | null;
  sections: MenuCategory[];
  defaultSectionId: string;
  venueId: string;
  currency: string;
  library: ModifierGroup[];
  timeZone: string;
  onDone: () => void;
  onCancel: () => void;
  onDelete?: () => void;
  saveLabel?: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <DishForm {...props}>
      {(form) => (
        <>
          {recipe}
          <View style={styles.actions}>
            {onDelete ? (
              <Button
                label={t('ownerMenu.deleteDish')}
                tone="secondary"
                labelColor={theme.error}
                onPress={onDelete}
                style={styles.short}
              />
            ) : null}
            <View style={styles.spacer} />
            <Button
              label={t('ownerKit.cancel')}
              tone="secondary"
              onPress={onCancel}
              style={styles.short}
            />
            <Button
              label={saveLabel ?? (props.item ? t('ownerMenu.saveDish') : t('ownerMenu.addDish'))}
              loading={form.saving}
              onPress={form.submit}
              style={styles.short}
            />
          </View>
        </>
      )}
    </DishForm>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  spacer: { flex: 1 },
  short: { minHeight: 40 },
});
