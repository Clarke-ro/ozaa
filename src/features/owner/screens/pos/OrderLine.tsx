import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MessageSquareText } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import type { DraftLine } from '../../desk/manualOrder';
import { Field } from '../../kit';
import { PickDishRow } from '../orders/PickDishRow';

// OrderLineInput.note allows 140 characters.
const NOTE_MAX = 140;

/**
 * One dish on the counter order: − and +, its add-on choices (the same row as Create order), and
 * "Add a note" for the kitchen on this dish only ("no pepper"). The note opens in place.
 */
export function OrderLine({
  line,
  currency,
  missing,
  onChange,
  onNote,
}: {
  line: DraftLine;
  currency: string;
  /** The required choice still to pick, after Charge found it missing. */
  missing: string | null;
  onChange: (next: DraftLine) => void;
  onNote: (note: string) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [open, setOpen] = useState(Boolean(line.note));
  const name = line.item.name.en;
  return (
    <View>
      <PickDishRow
        compact
        item={line.item}
        line={line}
        currency={currency}
        missing={missing}
        // PickDishRow rebuilds the line from its own fields, so the note is carried over here.
        onChange={(next) => onChange({ ...next, note: line.note })}
      />
      {open ? (
        <View style={styles.noteBox}>
          <Field
            icon={MessageSquareText}
            label={t('ownerPos.lineNote', { name })}
            value={line.note ?? ''}
            onChangeText={onNote}
            placeholder={t('ownerPos.lineNotePlaceholder')}
            maxLength={NOTE_MAX}
            autoFocus={!line.note}
          />
        </View>
      ) : (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t('ownerPos.addLineNoteFor', { name })}
          onPress={() => setOpen(true)}
          hitSlop={tokens.space[2]}
          style={styles.add}
        >
          <MessageSquareText size={12} color={theme.muted} />
          <Text style={[styles.addText, { color: theme.muted }]}>{t('ownerPos.addLineNote')}</Text>
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  noteBox: { paddingBottom: 6 },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    minHeight: 24,
    gap: 4,
    paddingBottom: 4,
  },
  addText: { fontSize: 11.5, lineHeight: 15 },
});
