import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import UtensilsCrossed from 'lucide-react-native/icons/utensils-crossed';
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
 * Visual dish preview card on the Review & Smart Merge step: straight-edged photo preview,
 * include checkbox, inline editable dish Name and Price, pre-filled indicator, clickable merge
 * action tag, and expandable Details editor for Section, Description, and Allergens.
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
  const [expanded, setExpanded] = useState(false);

  const missingPrice = item.pricePesewas === null;
  const flagged = missingPrice || item.confidence !== 'high';
  const warnColors = STATUS_TONES[theme.scheme].order;
  const skipped = !item.selected || item.mergeAction === 'skip';
  const hasAutoFilled = Boolean(
    item.description?.trim() || item.allergens?.length || item.photoUrl,
  );

  const mergeTone =
    item.mergeAction === 'update' ? 'info' : item.mergeAction === 'skip' ? 'bill' : 'success';

  const handlePrice = (value: string) => {
    setPriceText(value);
    onChange(updateDraftItemPrice(item, value));
  };

  const handleAllergens = (raw: string) => {
    const parsed = raw
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    onChange({ ...item, allergens: parsed });
  };

  return (
    <View
      style={[
        styles.card,
        {
          borderColor: flagged && !skipped ? warnColors.line : theme.line,
          backgroundColor: flagged && !skipped ? warnColors.bg : theme.surface,
          opacity: skipped ? 0.55 : 1,
        },
      ]}
    >
      <View style={styles.row}>
        <Pressable
          accessibilityRole="checkbox"
          aria-checked={item.selected}
          accessibilityLabel={item.name}
          onPress={() => onChange({ ...item, selected: !item.selected })}
          style={[
            styles.check,
            item.selected
              ? { backgroundColor: theme.text, borderColor: theme.text }
              : { backgroundColor: theme.surface, borderColor: theme.line },
          ]}
        >
          {item.selected ? <Check size={13} color={theme.surface} strokeWidth={3} /> : null}
        </Pressable>

        <View style={[styles.thumb, { borderColor: theme.line, backgroundColor: theme.wash }]}>
          {item.photoUrl ? (
            <VenueImage url={item.photoUrl} alt={item.name} style={StyleSheet.absoluteFill} />
          ) : (
            <UtensilsCrossed size={18} color={theme.meta} strokeWidth={1.8} />
          )}
        </View>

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
                  backgroundColor: theme.surface,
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

          {!expanded && item.description ? (
            <Text variant="caption" numberOfLines={2} style={{ color: theme.muted }}>
              {item.description}
            </Text>
          ) : null}

          <View style={styles.metaRow}>
            <View style={styles.metaLeft}>
              <Text variant="caption" numberOfLines={1} style={{ color: theme.muted }}>
                {item.categoryName}
                {!expanded && item.allergens && item.allergens.length > 0
                  ? ` · ${t('ownerMenu.contains', { list: item.allergens.join(', ') })}`
                  : ''}
              </Text>
              {hasAutoFilled ? (
                <View style={[styles.filledPill, { backgroundColor: theme.wash }]}>
                  <Text variant="caption" style={[styles.filledText, { color: theme.muted }]}>
                    {t('ownerMenu.import.filledBadge')}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={styles.metaActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => setExpanded((open) => !open)}
                style={[styles.detailBtn, { borderColor: theme.line, backgroundColor: theme.wash }]}
              >
                <Text variant="caption" style={[styles.detailText, { color: theme.text }]}>
                  {t(expanded ? 'ownerMenu.import.doneEditing' : 'ownerMenu.import.editDetails')}
                </Text>
                {expanded ? (
                  <ChevronUp size={13} color={theme.muted} />
                ) : (
                  <ChevronDown size={13} color={theme.muted} />
                )}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('ownerMenu.import.cycleAction', { name: item.name })}
                onPress={() =>
                  onChange({
                    ...item,
                    selected: true,
                    mergeAction: cycleMergeAction(
                      item.mergeAction,
                      Boolean(item.duplicateOfItemId),
                    ),
                  })
                }
              >
                <ToneTag
                  label={t(`ownerMenu.import.action.${item.mergeAction}`)}
                  tone={mergeTone}
                />
              </Pressable>
            </View>
          </View>

          {item.flagReason && !skipped ? (
            <Text
              variant="caption"
              style={{ color: warnColors.ink, fontFamily: fontFamily.strong }}
            >
              {item.flagReason}
            </Text>
          ) : null}
        </View>
      </View>

      {expanded ? (
        <View style={[styles.detailsPanel, { borderTopColor: theme.line }]}>
          <View style={styles.fieldGroup}>
            <Text variant="caption" style={[styles.fieldLabel, { color: theme.muted }]}>
              {t('ownerMenu.import.categoryField')}
            </Text>
            <TextField
              value={item.categoryName}
              onChangeText={(categoryName) => onChange({ ...item, categoryName })}
              accessibilityLabel={t('ownerMenu.import.categoryField')}
              style={[
                styles.detailInput,
                { color: theme.text, borderColor: theme.line, backgroundColor: theme.surface },
              ]}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text variant="caption" style={[styles.fieldLabel, { color: theme.muted }]}>
              {t('ownerMenu.import.descriptionField')}
            </Text>
            <TextField
              value={item.description ?? ''}
              onChangeText={(description) => onChange({ ...item, description })}
              multiline
              accessibilityLabel={t('ownerMenu.import.descriptionField')}
              style={[
                styles.detailInput,
                styles.detailTextarea,
                { color: theme.text, borderColor: theme.line, backgroundColor: theme.surface },
              ]}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text variant="caption" style={[styles.fieldLabel, { color: theme.muted }]}>
              {t('ownerMenu.import.allergensField')}
            </Text>
            <TextField
              value={(item.allergens ?? []).join(', ')}
              onChangeText={handleAllergens}
              placeholder={t('ownerMenu.import.allergensHint')}
              placeholderTextColor={theme.meta}
              accessibilityLabel={t('ownerMenu.import.allergensField')}
              style={[
                styles.detailInput,
                { color: theme.text, borderColor: theme.line, backgroundColor: theme.surface },
              ]}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 6,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.space[3],
    padding: tokens.space[3],
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 2,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  main: { flex: 1, gap: tokens.space[2], minWidth: 0 },
  topLine: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  nameInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 36,
    fontSize: 14.5,
    fontFamily: fontFamily.strong,
    paddingVertical: 4,
  },
  priceWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 36,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    width: 108,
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
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
  metaLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, minWidth: 0 },
  filledPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  filledText: { fontSize: 10.5, fontFamily: fontFamily.strong },
  metaActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
  },
  detailText: { fontSize: 11.5, fontFamily: fontFamily.strong },
  detailsPanel: {
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: tokens.space[3],
    gap: tokens.space[2] + 2,
  },
  fieldGroup: { gap: 4 },
  fieldLabel: { fontSize: 11.5, fontFamily: fontFamily.strong },
  detailInput: {
    minHeight: 36,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13.5,
    fontFamily: fontFamily.regular,
  },
  detailTextarea: { minHeight: 60 },
});
