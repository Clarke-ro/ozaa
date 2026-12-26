import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MessageSquareText, Minus, Plus, Trash2, UtensilsCrossed } from 'lucide-react-native';
import { pesewas } from '@/lib/brand';
import { pickOption } from '@/lib/dishLogic';
import { unitPrice } from '@/lib/dishRules';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { useTheme } from '@/ui/theme';
import type { DraftLine } from '../../desk/manualOrder';
import { Field } from '../../kit';
import { lineCap, lineTotalPesewas } from '../../pos/register';

// OrderLineInput.note allows 140 characters.
const NOTE_MAX = 140;

/**
 * One item row inside the Current Sale card:
 * - Desktop (`!compact`): 6-column single row matching the Register reference layout.
 * - Tablet & Phone (`compact`): crisp 2-row layout (thumb + dish name + trash on row 1;
 *   unit price + stepper + bold total on row 2) so dish names stay wide and readable down to 320px.
 */
export function CurrentSaleLine({
  line,
  currency,
  missing,
  compact = false,
  locked = false,
  onChange,
  onRemove,
  onNote,
}: {
  line: DraftLine;
  currency: string;
  /** Name of the required modifier group still to pick, when Pay flagged it missing. */
  missing: string | null;
  compact?: boolean;
  locked?: boolean;
  onChange: (next: DraftLine) => void;
  onRemove: () => void;
  onNote: (text: string) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [noteOpen, setNoteOpen] = useState(Boolean(line.note));
  const { item } = line;
  const name = item.name.en;
  const cutout = Boolean(item.photo?.cutout);
  const each = formatMoney(pesewas(unitPrice(item)), currency);
  const total = formatMoney(lineTotalPesewas(line), currency);
  const maxQty = lineCap(item);
  const plusDisabled = locked || line.quantity >= maxQty;

  const thumb = (
    <View style={[styles.thumb, { backgroundColor: theme.wash }]}>
      {item.photo ? (
        <VenueImage
          url={item.photo.url}
          alt={item.photo.alt ?? name}
          blurhash={item.photo.blurhash}
          transparent={cutout}
          fit={cutout ? 'contain' : 'cover'}
          style={styles.thumbImg}
        />
      ) : (
        <UtensilsCrossed size={16} color={theme.meta} strokeWidth={1.8} />
      )}
    </View>
  );

  const nameBlock = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('ownerPos.addLineNoteFor', { name })}
      disabled={locked}
      onPress={() => setNoteOpen((open) => !open)}
      style={styles.nameCol}
    >
      <Text
        numberOfLines={2}
        style={[styles.name, { color: theme.text, fontFamily: theme.fonts.strong }]}
      >
        {name}
      </Text>
      {line.note && !noteOpen ? (
        <Text numberOfLines={1} style={[styles.notePreview, { color: theme.muted }]}>
          {line.note}
        </Text>
      ) : null}
    </Pressable>
  );

  const stepper = (
    <View
      style={[
        styles.stepper,
        { borderColor: theme.line, backgroundColor: theme.surface },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('ownerPos.oneLess', { name })}
        disabled={locked}
        hitSlop={4}
        onPress={() => onChange({ ...line, quantity: line.quantity - 1 })}
        style={({ pressed }) => [
          styles.stepBtn,
          pressed && { backgroundColor: theme.wash },
          locked && styles.disabled,
        ]}
      >
        <Minus size={12} color={theme.text} strokeWidth={2.2} />
      </Pressable>
      <Text
        accessibilityLabel={t('ownerPos.inOrderOf', { name, count: line.quantity })}
        style={[styles.qty, { color: theme.text, fontFamily: theme.fonts.strong }]}
      >
        {line.quantity}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('ownerPos.oneMore', { name })}
        hitSlop={4}
        disabled={plusDisabled}
        onPress={() => onChange({ ...line, quantity: line.quantity + 1 })}
        style={({ pressed }) => [
          styles.stepBtn,
          pressed && { backgroundColor: theme.wash },
          plusDisabled && styles.disabled,
        ]}
      >
        <Plus size={12} color={theme.text} strokeWidth={2.2} />
      </Pressable>
    </View>
  );

  const trashBtn = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('ownerPos.removeLine', { name })}
      disabled={locked}
      hitSlop={4}
      onPress={onRemove}
      style={({ pressed }) => [
        styles.trashBtn,
        pressed && { backgroundColor: theme.wash },
        locked && styles.disabled,
      ]}
    >
      <Trash2 size={15} color={theme.muted} strokeWidth={1.9} />
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      {compact ? (
        <>
          <View style={styles.row}>
            {thumb}
            {nameBlock}
            {trashBtn}
          </View>
          <View style={styles.compactControls}>
            <Text style={[styles.unitPrice, { color: theme.muted }]}>{each}</Text>
            <View style={styles.compactRight}>
              {stepper}
              <Text
                numberOfLines={1}
                style={[styles.lineTotal, { color: theme.text, fontFamily: theme.fonts.strong }]}
              >
                {total}
              </Text>
            </View>
          </View>
        </>
      ) : (
        <View style={styles.row}>
          {thumb}
          {nameBlock}
          <Text style={[styles.unitPrice, { color: theme.muted }]}>{each}</Text>
          {stepper}
          <Text
            numberOfLines={1}
            style={[styles.lineTotal, { color: theme.text, fontFamily: theme.fonts.strong }]}
          >
            {total}
          </Text>
          {trashBtn}
        </View>
      )}

      {item.modifierGroups.length > 0 ? (
        <View style={styles.modifiers}>
          {item.modifierGroups.map((group) => (
            <View key={group.id} style={styles.group}>
              <Text
                variant="caption"
                style={{ color: missing === group.name.en ? theme.error : theme.muted }}
              >
                {group.name.en}
                {group.min > 0 ? ` · ${t('ownerOrders.create.required')}` : ''}
              </Text>
              <View style={styles.options}>
                {group.options.map((option) => {
                  const on = (line.picks[group.id] ?? []).includes(option.id);
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole={group.max === 1 ? 'radio' : 'checkbox'}
                      aria-checked={on}
                      accessibilityLabel={option.name.en}
                      disabled={locked}
                      onPress={() =>
                        onChange({
                          ...line,
                          picks: {
                            ...line.picks,
                            [group.id]: pickOption(group, line.picks[group.id] ?? [], option.id),
                          },
                        })
                      }
                      style={[
                        styles.chip,
                        {
                          borderColor: on ? theme.ink : theme.line,
                          backgroundColor: on ? theme.tint : theme.surface,
                        },
                      ]}
                    >
                      <Text variant="caption" style={{ color: on ? theme.badgeInk : theme.text }}>
                        {option.name.en}
                        {option.pricePesewas
                          ? ` +${formatMoney(pesewas(option.pricePesewas), currency)}`
                          : ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {noteOpen ? (
        <View style={styles.noteBox}>
          <Field
            icon={MessageSquareText}
            label={t('ownerPos.lineNote', { name })}
            value={line.note ?? ''}
            onChangeText={locked ? () => undefined : onNote}
            placeholder={t('ownerPos.lineNotePlaceholder')}
            maxLength={NOTE_MAX}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: 10, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  compactControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 48,
    gap: 8,
  },
  compactRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  thumbImg: { width: '100%', height: '100%' },
  nameCol: { flex: 1, minWidth: 0, justifyContent: 'center', minHeight: 28 },
  name: { fontSize: 13.5, lineHeight: 17 },
  notePreview: { fontSize: 11.5, lineHeight: 15, marginTop: 1 },
  unitPrice: {
    fontSize: 12.5,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
    overflow: 'hidden',
    flexShrink: 0,
  },
  stepBtn: { width: 26, height: 28, alignItems: 'center', justifyContent: 'center' },
  qty: {
    minWidth: 20,
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 17,
    fontVariant: ['tabular-nums'],
  },
  lineTotal: {
    minWidth: 48,
    textAlign: 'right',
    fontSize: 13.5,
    lineHeight: 17,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  trashBtn: {
    width: 28,
    height: 28,
    borderRadius: tokens.owner.controls.radius,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  disabled: { opacity: 0.35 },
  modifiers: { paddingLeft: 48, gap: 6 },
  group: { gap: 4 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    minHeight: 28,
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
  },
  noteBox: { paddingLeft: 48 },
});
