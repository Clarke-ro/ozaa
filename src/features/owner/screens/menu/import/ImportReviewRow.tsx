import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react-native';
import type { MenuImportItem } from '@/lib/api/types';
import { STATUS_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { VenueImage } from '@/ui/VenueImage';
import { fontFamily, useTheme } from '@/ui/theme';
import { ToneTag } from '../../../kit';
import { cycleMergeAction, formatPesewasInput, updateDraftItemPrice } from './importDraftState';

/**
 * One editable row on the Review & Smart Merge list: include checkbox, optional extracted dish
 * thumbnail, inline dish name and section, inline GH₵ price (amber highlight when flagged/missing),
 * extracted description and allergens, and clickable merge tag.
 */
export function ImportReviewRow({
  item,
  currencySymbol,
  onChange,
}: {
  item: MenuImportItem;
  currencySymbol: string;
  onChange: (next: MenuImportItem) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [priceText, setPriceText] = useState(() => formatPesewasInput(item.pricePesewas));

  const missingPrice = item.pricePesewas === null;
  const flagged = missingPrice || item.confidence !== 'high';
  const warnColors = STATUS_TONES[theme.scheme].order;
  const skipped = !item.selected || item.mergeAction === 'skip';

  const mergeTone =
    item.mergeAction === 'update' ? 'info' : item.mergeAction === 'skip' ? 'bill' : 'success';

  const handlePrice = (value: string) => {
    setPriceText(value);
    onChange(updateDraftItemPrice(item, value));
  };

  return (
    <View
      style={[
        styles.row,
        {
          borderColor: flagged && !skipped ? warnColors.line : theme.line,
          backgroundColor: flagged && !skipped ? warnColors.bg : theme.white,
          opacity: skipped ? 0.55 : 1,
        },
      ]}
    >
      <Pressable
        accessibilityRole="checkbox"
        aria-checked={item.selected}
        accessibilityLabel={item.name}
        onPress={() => onChange({ ...item, selected: !item.selected })}
        style={[
          styles.check,
          item.selected
            ? { backgroundColor: theme.text, borderColor: theme.text }
            : { backgroundColor: theme.white, borderColor: theme.line },
        ]}
      >
        {item.selected ? <Check size={13} color={theme.white} strokeWidth={3} /> : null}
      </Pressable>

      {item.photoUrl ? (
        <View style={[styles.thumb, { borderColor: theme.line, backgroundColor: theme.wash }]}>
          <VenueImage url={item.photoUrl} alt={item.name} style={StyleSheet.absoluteFill} />
        </View>
      ) : null}

      <View style={styles.main}>
        <View style={styles.topLine}>
          <TextField
            value={item.name}
            onChangeText={(name) => onChange({ ...item, name })}
            accessibilityLabel={t('ownerMenu.dishName')}
            style={[styles.nameInput, { color: theme.text }]}
          />
          <View
            style={[
              styles.priceWrap,
              {
                borderColor: missingPrice && !skipped ? warnColors.ink : theme.line,
                backgroundColor: theme.white,
              },
            ]}
          >
            <Text variant="caption" style={{ color: theme.muted }}>
              {currencySymbol}
            </Text>
            <TextField
              inBox
              value={priceText}
              onChangeText={handlePrice}
              placeholder="0"
              placeholderTextColor={theme.meta}
              keyboardType="decimal-pad"
              accessibilityLabel={t('ownerMenu.import.priceFor', { name: item.name })}
              style={[styles.priceInput, { color: theme.text }]}
            />
          </View>
        </View>

        {item.description ? (
          <Text variant="caption" numberOfLines={2} style={{ color: theme.muted }}>
            {item.description}
          </Text>
        ) : null}

        <View style={styles.metaRow}>
          <Text variant="caption" style={{ color: theme.muted }}>
            {item.categoryName}
            {item.allergens && item.allergens.length > 0
              ? ` · ${t('ownerMenu.contains', { list: item.allergens.join(', ') })}`
              : ''}
            {item.sourceRef ? ` · ${item.sourceRef}` : ''}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('ownerMenu.import.cycleAction', { name: item.name })}
            onPress={() =>
              onChange({
                ...item,
                selected: true,
                mergeAction: cycleMergeAction(item.mergeAction, Boolean(item.duplicateOfItemId)),
              })
            }
          >
            <ToneTag label={t(`ownerMenu.import.action.${item.mergeAction}`)} tone={mergeTone} />
          </Pressable>
        </View>

        {item.flagReason && !skipped ? (
          <Text variant="caption" style={{ color: warnColors.ink, fontFamily: fontFamily.strong }}>
            {item.flagReason}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.space[3],
    padding: tokens.space[3],
    borderRadius: 10,
    borderWidth: 1,
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    marginTop: 2,
  },
  main: { flex: 1, gap: tokens.space[2] },
  topLine: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  nameInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 36,
    fontSize: 15,
    fontFamily: fontFamily.strong,
    paddingVertical: 4,
  },
  priceWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 36,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    width: 112,
    overflow: 'hidden',
  },
  priceInput: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    textAlign: 'right',
    fontSize: 14,
    fontFamily: fontFamily.strong,
    paddingVertical: 0,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
});
