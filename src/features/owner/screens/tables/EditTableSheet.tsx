import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Hash, MapPin, Users } from 'lucide-react-native';
import type { Table, TablePatch } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { Chips, Field, ModalSheet } from '../../kit';
import { checkTable, tableDraftOf, type TableDraft } from '../../desk/tableForm';

/**
 * Edit one table: its name, the area it is in and how many it seats (BUILD.md 9b.2). Areas become
 * the tabs on the Floor's plan, and seats decide how big the table is drawn there. Under them, a
 * new QR code for the table, for when a photo of the code got out or a card went missing.
 */
export function EditTableSheet({
  table,
  areas,
  onClose,
  onSave,
  saving,
  onNewQr,
}: {
  table: Table;
  /** Areas other tables already use, offered as one-tap choices. */
  areas: readonly string[];
  onClose: () => void;
  onSave: (patch: TablePatch) => void;
  saving: boolean;
  /** Asks to give the table a new QR code (the screen confirms first). */
  onNewQr: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [draft, setDraft] = useState<TableDraft>(() => tableDraftOf(table));
  const [showErrors, setShowErrors] = useState(false);
  const check = checkTable(draft);
  const error = (field: 'label' | 'area' | 'seats') =>
    showErrors && !check.ok && check.field === field
      ? t(`ownerTables.edit.err.${field}`)
      : undefined;
  const set = (field: keyof TableDraft) => (text: string) => setDraft({ ...draft, [field]: text });
  const save = () => {
    if (!check.ok) {
      setShowErrors(true);
      return;
    }
    onSave(check.patch);
  };

  return (
    <ModalSheet visible onClose={onClose} title={t('ownerTables.edit.title')}>
      <Field
        icon={Hash}
        label={t('ownerTables.edit.name')}
        value={draft.label}
        onChangeText={set('label')}
        maxLength={30}
        autoCapitalize="words"
        error={error('label')}
      />
      <View style={styles.group}>
        <Field
          icon={MapPin}
          label={t('ownerTables.edit.area')}
          hint={t('ownerTables.edit.areaHint')}
          value={draft.area}
          onChangeText={set('area')}
          maxLength={30}
          autoCapitalize="words"
          error={error('area')}
        />
        {areas.length > 0 ? (
          <Chips
            single
            label={t('ownerTables.edit.areaPick')}
            options={areas.map((area) => ({ id: area, label: area }))}
            selected={areas.includes(draft.area.trim()) ? [draft.area.trim()] : []}
            onChange={([area]) => set('area')(area ?? '')}
          />
        ) : null}
      </View>
      <Field
        icon={Users}
        label={t('ownerTables.edit.seats')}
        hint={t('ownerTables.edit.seatsHint')}
        value={draft.seats}
        onChangeText={set('seats')}
        keyboardType="number-pad"
        maxLength={2}
        error={error('seats')}
      />
      <Button label={t('ownerTables.edit.save')} onPress={save} loading={saving} />
      <View style={styles.group}>
        <Text variant="body-strong">{t('ownerTables.edit.newQr')}</Text>
        <Text variant="caption" style={{ color: theme.meta }}>
          {t('ownerTables.edit.newQrHint')}
        </Text>
        <Button label={t('ownerTables.edit.newQr')} tone="secondary" onPress={onNewQr} />
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: tokens.space[2] },
});
