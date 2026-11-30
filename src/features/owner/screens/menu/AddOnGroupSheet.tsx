import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ModifierGroup } from '@/lib/api/types';
import { checkGroup } from '@/lib/addOns';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ConfirmDialog, ModalSheet } from '../../kit';
import { GroupCard } from './GroupCard';
import { useAddOnLibrary } from './useAddOnLibrary';

export type Editing = { group: ModifierGroup; isNew: boolean };

/**
 * One shared add-on group (Menu.modifierGroups), new or being edited, with the same card the dish
 * page uses. Opened from the Menu screen's Add-ons tab; it closes once saved or deleted. Each dish
 * picks its groups on its own page.
 */
export function AddOnGroupSheet({
  start,
  venueId,
  slug,
  onClose,
}: {
  start: Editing;
  venueId: string;
  slug: string;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { save, remove, inputOf } = useAddOnLibrary(venueId, slug);
  const [group, setGroup] = useState(start.group);
  const [showError, setShowError] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const problem = checkGroup(inputOf(group));

  const footer = (
    <View style={styles.footer}>
      {start.isNew ? null : (
        <Button
          label={t('ownerMenu.library.delete')}
          tone="secondary"
          onPress={() => setDeleting(true)}
        />
      )}
      <Button
        label={t('ownerMenu.library.save')}
        style={styles.flex}
        loading={save.isPending}
        onPress={() =>
          problem
            ? setShowError(true)
            : save.mutate({ group, isNew: start.isNew }, { onSuccess: onClose })
        }
      />
    </View>
  );

  return (
    <ModalSheet
      visible
      onClose={onClose}
      title={start.isNew ? t('ownerMenu.library.new') : t('ownerMenu.library.edit')}
      footer={footer}
    >
      <View style={styles.stack}>
        <GroupCard
          group={group}
          onChange={setGroup}
          onRemove={() => (start.isNew ? onClose() : setDeleting(true))}
        />
        {showError && problem ? (
          <Text variant="caption" style={{ color: theme.error }}>
            {t('ownerMenu.library.err')}
          </Text>
        ) : null}
      </View>
      <ConfirmDialog
        visible={deleting}
        destructive
        title={t('ownerMenu.library.confirmDelete', { name: group.name.en ?? '' })}
        message={t('ownerMenu.library.confirmDeleteBody')}
        confirmLabel={t('ownerMenu.delete')}
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false);
          remove.mutate(start.group.id, { onSuccess: onClose });
        }}
      />
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[3], alignItems: 'stretch' },
  footer: { flex: 1, flexDirection: 'row', gap: tokens.space[2] },
  flex: { flex: 1 },
});
