import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type { ShiftNoteInput } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { Field, FilterChipBar, ModalSheet, toast } from '../../kit';

const KINDS: readonly ShiftNoteInput['kind'][] = ['shift_start', 'shift_end', 'handover', 'note'];

/** Modal sheet allowing floor, kitchen, and desk staff to log shift changes and handovers. */
export function ShiftNoteSheet({
  venueId,
  visible,
  onClose,
}: {
  venueId: string;
  visible: boolean;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const client = useQueryClient();
  const [kind, setKind] = useState<ShiftNoteInput['kind']>('handover');
  const [note, setNote] = useState('');

  const save = useMutation({
    mutationFn: () => api.ownerCreateShiftNote(venueId, { kind, note: note.trim() }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ownerKeys.activity(venueId) });
      setNote('');
      setKind('handover');
      toast.success(t('ownerLog.shiftModal.saved'));
      onClose();
    },
    onError: () => toast.error(t('ownerKit.saveFailed')),
  });

  const canSubmit = note.trim().length > 0 && !save.isPending;

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title={t('ownerLog.shiftModal.title')}
      subtitle={t('ownerLog.shiftModal.subtitle')}
      footer={
        <>
          <View style={styles.flex}>
            <Button label={t('common.cancel')} tone="secondary" onPress={onClose} />
          </View>
          <View style={styles.flex}>
            <Button
              label={t('ownerLog.shiftModal.save')}
              loading={save.isPending}
              disabled={!canSubmit}
              onPress={() => save.mutate()}
            />
          </View>
        </>
      }
    >
      <View style={styles.block}>
        <Text variant="caption" style={{ color: theme.muted, fontFamily: theme.fonts.strong }}>
          {t('ownerLog.shiftModal.kindLabel')}
        </Text>
        <FilterChipBar<ShiftNoteInput['kind']>
          label={t('ownerLog.shiftModal.kindLabel')}
          role="radio"
          value={kind}
          onChange={setKind}
          options={KINDS.map((id) => ({ id, label: t(`ownerLog.shiftKinds.${id}`) }))}
        />
      </View>
      <Field
        label={t('ownerLog.shiftModal.noteLabel')}
        value={note}
        onChangeText={setNote}
        placeholder={t('ownerLog.shiftModal.notePlaceholder')}
        multiline
        maxLength={280}
        hint={t('ownerLog.shiftModal.privacyHint')}
      />
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  block: { gap: tokens.space[2] },
  flex: { flex: 1 },
});
