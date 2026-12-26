import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus, StickyNote, Tag, X } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';
import { Field } from '../../kit';
import { normalizePromoCode } from '../../pos/counterPromo';

/**
 * Order-level note and promo code controls below Current Sale items.
 * On phones (`showPromoButton`), exposes "+ Add promo code" alongside "+ Add note" because the
 * phone ModalSheet header replaces the desktop card header's ⋮ menu.
 */
export function TicketPromoSection({
  note,
  noteOpen,
  promoCode,
  promoOpen,
  draftCode,
  discountFormatted,
  invalidCode,
  showPromoButton,
  locked = false,
  onOpenNote,
  onNote,
  onOpenPromo,
  onDraftCode,
  onApplyCode,
  onRemovePromo,
}: {
  note: string;
  noteOpen: boolean;
  promoCode: string | null;
  promoOpen: boolean;
  draftCode: string;
  discountFormatted: string | null;
  invalidCode: boolean;
  showPromoButton: boolean;
  locked?: boolean;
  onOpenNote: () => void;
  onNote: (next: string) => void;
  onOpenPromo: () => void;
  onDraftCode: (next: string) => void;
  onApplyCode: () => void;
  onRemovePromo: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const showNoteField = noteOpen || note.length > 0;
  const canApply = !locked && Boolean(normalizePromoCode(draftCode));

  return (
    <View style={styles.extras}>
      {!showNoteField || (showPromoButton && !promoCode && !promoOpen) ? (
        <View style={styles.pillRow}>
          {!showNoteField ? (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={t('ownerPos.addNote')}
              disabled={locked}
              onPress={onOpenNote}
              style={[styles.pillBtn, { backgroundColor: theme.wash, borderColor: theme.line }]}
            >
              <Plus size={14} color={theme.muted} strokeWidth={2.2} />
              <Text
                variant="caption"
                style={{ color: theme.muted, fontFamily: theme.fonts.strong }}
              >
                {t('ownerPos.addNote')}
              </Text>
            </PressableScale>
          ) : null}

          {showPromoButton && !promoCode && !promoOpen ? (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={t('ownerPos.addPromo')}
              disabled={locked}
              onPress={onOpenPromo}
              style={[styles.pillBtn, { backgroundColor: theme.wash, borderColor: theme.line }]}
            >
              <Tag size={13} color={theme.muted} strokeWidth={2} />
              <Text
                variant="caption"
                style={{ color: theme.muted, fontFamily: theme.fonts.strong }}
              >
                {t('ownerPos.addPromo')}
              </Text>
            </PressableScale>
          ) : null}
        </View>
      ) : null}

      {showNoteField ? (
        <Field
          icon={StickyNote}
          label={t('ownerPos.note')}
          value={note}
          onChangeText={locked ? () => undefined : onNote}
          placeholder={t('ownerPos.notePlaceholder')}
          maxLength={200}
        />
      ) : null}

      {promoCode ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ownerPos.removePromo', { code: promoCode })}
          disabled={locked}
          onPress={onRemovePromo}
          style={[styles.promoPill, { backgroundColor: theme.wash }]}
        >
          <Tag size={13} color={theme.muted} strokeWidth={2} />
          <Text variant="caption" style={{ fontFamily: theme.fonts.strong, color: theme.text }}>
            {discountFormatted ? `${promoCode} · −${discountFormatted}` : promoCode}
          </Text>
          <X size={14} color={theme.muted} strokeWidth={2} />
        </Pressable>
      ) : promoOpen ? (
        <View style={styles.promoRow}>
          <TextField
            accessibilityLabel={t('ownerPos.promoCode')}
            value={draftCode}
            editable={!locked}
            onChangeText={(text) => onDraftCode(text.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            placeholder={t('ownerPos.promoPlaceholder')}
            placeholderTextColor={theme.meta}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={20}
            returnKeyType="done"
            onSubmitEditing={onApplyCode}
            style={[
              styles.promoInput,
              { borderColor: theme.line, backgroundColor: theme.surface, color: theme.text },
            ]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('ownerPos.applyPromo')}
            disabled={!canApply}
            onPress={onApplyCode}
            style={[
              styles.promoApply,
              {
                borderColor: theme.line,
                backgroundColor: theme.wash,
                opacity: canApply ? 1 : 0.45,
              },
            ]}
          >
            <Text variant="caption" style={{ fontFamily: theme.fonts.strong, color: theme.text }}>
              {t('ownerPos.applyPromo')}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {invalidCode ? (
        <Text variant="caption" style={{ color: theme.error }}>
          {t('ownerPos.promoInvalid')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  extras: { paddingTop: 10, paddingBottom: 8, gap: 8 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  promoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: tokens.owner.controls.radius,
  },
  promoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  promoInput: {
    flex: 1,
    minHeight: 36,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    paddingHorizontal: 10,
    fontSize: 13,
  },
  promoApply: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
