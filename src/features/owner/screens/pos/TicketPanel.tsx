import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { StickyNote, Tag, X } from 'lucide-react-native';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Button, SlimButtons } from '@/ui/Button';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';
import type { DraftLine, ManualOrderCheck } from '../../desk/manualOrder';
import { Field } from '../../kit';
import { normalizePromoCode, type CounterPromoPreview } from '../../pos/counterPromo';
import type { DeliveryDraft, OrderKind } from '../../pos/orderWhere';
import { lineCount, setLineNote, setQuantity } from '../../pos/register';
import { OrderLine } from './OrderLine';
import { OrderWhere } from './OrderWhere';

// Cap the items scroll area to ~3 compact lines so the checkout sidebar stays short and anchored.
const MAX_VISIBLE_LINES = 3;
const ITEMS_CAP_HEIGHT = 180;

/**
 * The counter checkout panel: starts flush with the page header on wide screens and hides when the
 * cart is empty. Order items scroll cleanly inside a 3-row cap so totals, order type, and Charge
 * always remain anchored inside the screen height.
 */
export function TicketPanel({
  venueId,
  lines,
  check,
  promoCode,
  promoPreview,
  missing,
  whereError,
  note,
  orderKind,
  tableCode,
  delivery,
  deliveryFeePesewas,
  currency,
  sending,
  onLines,
  onNote,
  onOrderKind,
  onTable,
  onDelivery,
  onPromoCode,
  onClear,
  onSend,
  onCharge,
  titled = true,
}: {
  venueId: string;
  /** False inside the phone's sheet, which already shows the title. */
  titled?: boolean;
  lines: DraftLine[];
  check: ManualOrderCheck;
  promoCode: string | null;
  promoPreview: CounterPromoPreview;
  /** The required choice staff still have to pick, after Charge found it missing. */
  missing: { key: string; group: string } | null;
  whereError: 'pick_type' | 'pick_table' | 'delivery_details' | null;
  note: string;
  orderKind: OrderKind;
  tableCode: string | null;
  delivery: DeliveryDraft;
  deliveryFeePesewas: number;
  currency: string;
  /** Send to kitchen is on its way. */
  sending: boolean;
  onLines: (next: DraftLine[]) => void;
  onNote: (next: string) => void;
  onOrderKind: (next: Exclude<OrderKind, null>) => void;
  onTable: (code: string | null) => void;
  onDelivery: (next: DeliveryDraft) => void;
  onPromoCode: (code: string | null) => void;
  onClear: () => void;
  onSend: () => void;
  onCharge: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [noteOpen, setNoteOpen] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [draftCode, setDraftCode] = useState('');
  const extraDelivery = orderKind === 'delivery' ? deliveryFeePesewas : 0;
  const netPesewas = check.ok ? promoPreview.totalPesewas + extraDelivery : null;
  const total = netPesewas !== null ? formatMoney(pesewas(netPesewas), currency) : null;
  const discount =
    promoPreview.discountPesewas > 0
      ? formatMoney(pesewas(promoPreview.discountPesewas), currency)
      : null;
  const count = lineCount(lines);
  const empty = lines.length === 0;
  const showNoteField = noteOpen || note.length > 0;

  const applyCode = () => {
    const clean = normalizePromoCode(draftCode);
    if (!clean) return;
    onPromoCode(clean);
    setDraftCode('');
    setPromoOpen(false);
  };

  return (
    <View style={styles.panel}>
      <View style={[styles.head, { borderBottomColor: theme.line }]}>
        <View style={styles.titleRow}>
          {titled ? (
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: theme.text, fontFamily: theme.fonts.strong }]}
            >
              {t('ownerPos.order')}
            </Text>
          ) : null}
          <View style={[styles.countPill, { backgroundColor: theme.wash }]}>
            <Text
              variant="caption"
              style={[styles.itemCount, { color: theme.muted, fontFamily: theme.fonts.strong }]}
            >
              {t('ownerPos.itemCount', { count })}
            </Text>
          </View>
        </View>
        {!empty ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={t('ownerPos.clear')}
            onPress={() => {
              onClear();
              setNoteOpen(false);
              setPromoOpen(false);
            }}
            hitSlop={tokens.space[2]}
            style={styles.clearBtn}
          >
            <Text variant="caption" style={{ color: theme.muted, fontFamily: theme.fonts.strong }}>
              {t('ownerPos.clear')}
            </Text>
          </PressableScale>
        ) : null}
      </View>

      <View style={[styles.whereSection, { borderBottomColor: theme.line }]}>
        <OrderWhere
          venueId={venueId}
          kind={orderKind}
          tableCode={tableCode}
          delivery={delivery}
          currency={currency}
          error={whereError}
          onKind={onOrderKind}
          onTable={onTable}
          onDelivery={onDelivery}
        />
      </View>

      <View style={styles.linesBlock}>
        {lines.length > MAX_VISIBLE_LINES ? (
          <View style={styles.scrollHint}>
            <Text variant="caption" style={{ color: theme.meta }}>
              {t('ownerPos.scrollMore', { shown: MAX_VISIBLE_LINES, total: lines.length })}
            </Text>
          </View>
        ) : null}
        <ScrollView
          style={styles.linesScroll}
          contentContainerStyle={styles.linesContent}
          nestedScrollEnabled
          showsVerticalScrollIndicator
        >
          {empty ? (
            <Text variant="body" style={[styles.empty, { color: theme.muted }]}>
              {t('ownerPos.empty')}
            </Text>
          ) : (
            lines.map((line, idx) => (
              <View
                key={line.key}
                style={[
                  idx > 0 && {
                    borderTopColor: theme.line,
                    borderTopWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <OrderLine
                  line={line}
                  currency={currency}
                  missing={missing?.key === line.key ? missing.group : null}
                  onChange={(next) =>
                    onLines(
                      next.quantity === 0
                        ? setQuantity(lines, line.key, 0)
                        : lines.map((l) => (l.key === line.key ? next : l)),
                    )
                  }
                  onNote={(text) => onLines(setLineNote(lines, line.key, text))}
                />
              </View>
            ))
          )}
        </ScrollView>
      </View>

      {!empty ? (
        <View style={[styles.extras, { borderTopColor: theme.line }]}>
          <View style={styles.triggerRow}>
            {!showNoteField ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={t('ownerPos.addNote')}
                onPress={() => setNoteOpen(true)}
                style={[
                  styles.triggerBtn,
                  { borderColor: theme.line, backgroundColor: theme.surface },
                ]}
              >
                <StickyNote size={13} color={theme.muted} strokeWidth={2} />
                <Text
                  variant="caption"
                  style={{ color: theme.muted, fontFamily: theme.fonts.strong }}
                >
                  {t('ownerPos.addNote')}
                </Text>
              </PressableScale>
            ) : null}
            {!promoCode && !promoOpen ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={t('ownerPos.addPromo')}
                onPress={() => setPromoOpen(true)}
                style={[
                  styles.triggerBtn,
                  { borderColor: theme.line, backgroundColor: theme.surface },
                ]}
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

          {showNoteField ? (
            <Field
              icon={StickyNote}
              label={t('ownerPos.note')}
              value={note}
              onChangeText={onNote}
              placeholder={t('ownerPos.notePlaceholder')}
              maxLength={200}
            />
          ) : null}

          {promoCode ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('ownerPos.removePromo', { code: promoCode })}
              onPress={() => onPromoCode(null)}
              style={[styles.promoPill, { backgroundColor: theme.wash }]}
            >
              <Text variant="caption" style={{ fontFamily: theme.fonts.strong, color: theme.text }}>
                {discount ? `${promoCode} · −${discount}` : promoCode}
              </Text>
              <X size={14} color={theme.muted} strokeWidth={2} />
            </Pressable>
          ) : promoOpen ? (
            <View style={styles.promoRow}>
              <TextField
                accessibilityLabel={t('ownerPos.promoCode')}
                value={draftCode}
                onChangeText={(text) => setDraftCode(text.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder={t('ownerPos.promoPlaceholder')}
                placeholderTextColor={theme.meta}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={20}
                returnKeyType="done"
                onSubmitEditing={applyCode}
                style={[
                  styles.promoInput,
                  { borderColor: theme.line, backgroundColor: theme.white, color: theme.text },
                ]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('ownerPos.applyPromo')}
                disabled={!normalizePromoCode(draftCode)}
                onPress={applyCode}
                style={[
                  styles.promoApply,
                  {
                    borderColor: theme.line,
                    backgroundColor: theme.surface,
                    opacity: normalizePromoCode(draftCode) ? 1 : 0.45,
                  },
                ]}
              >
                <Text variant="caption" style={{ fontFamily: theme.fonts.strong }}>
                  {t('ownerPos.applyPromo')}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {promoPreview.invalidCode ? (
            <Text variant="caption" style={{ color: theme.error }}>
              {t('ownerPos.promoInvalid')}
            </Text>
          ) : null}
        </View>
      ) : null}

      <View style={[styles.foot, { borderTopColor: theme.line }]}>
        {extraDelivery > 0 ? (
          <View style={styles.summaryRow}>
            <Text variant="caption" style={{ color: theme.muted }}>
              {t('ownerPos.deliveryFee')}
            </Text>
            <Text variant="caption" style={[styles.num, { color: theme.muted }]}>
              {formatMoney(pesewas(extraDelivery), currency)}
            </Text>
          </View>
        ) : null}
        {discount ? (
          <View style={styles.summaryRow}>
            <Text variant="caption" style={{ color: theme.muted }}>
              {t('ownerPos.discount')}
            </Text>
            <Text variant="caption" style={[styles.num, { color: theme.muted }]}>
              −{discount}
            </Text>
          </View>
        ) : null}
        <View style={styles.total}>
          <Text style={[styles.totalLabel, { color: theme.text, fontFamily: theme.fonts.strong }]}>
            {t('ownerPos.total')}
          </Text>
          <Text
            style={[
              styles.totalValue,
              styles.num,
              { color: theme.text, fontFamily: theme.fonts.strong },
            ]}
          >
            {total ?? formatMoney(pesewas(0), currency)}
          </Text>
        </View>
        <SlimButtons.Provider value>
          <View style={styles.actions}>
            <Button
              tone="secondary"
              label={t('ownerPos.send')}
              accessibilityHint={t('ownerPos.sendHint')}
              disabled={empty}
              loading={sending}
              onPress={onSend}
              style={[styles.flex, styles.actionBtn]}
            />
            <Button
              label={total ? t('ownerPos.charge', { total }) : t('ownerPos.chargeEmpty')}
              disabled={empty || sending}
              onPress={onCharge}
              style={[styles.flex, styles.actionBtn]}
            />
          </View>
        </SlimButtons.Provider>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flexShrink: 1, minHeight: 0 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontSize: 15, lineHeight: 20 },
  countPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 5,
  },
  itemCount: { fontSize: 11, lineHeight: 15, fontVariant: ['tabular-nums'] },
  clearBtn: { minHeight: 28, justifyContent: 'center', paddingHorizontal: 4 },
  whereSection: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  linesBlock: { paddingHorizontal: 14 },
  scrollHint: {
    paddingTop: 6,
    paddingBottom: 2,
  },
  linesScroll: { maxHeight: ITEMS_CAP_HEIGHT },
  linesContent: { paddingVertical: 2 },
  empty: { paddingVertical: tokens.space[6], textAlign: 'center' },
  extras: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  triggerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  triggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 30,
    paddingHorizontal: 9,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
  },
  promoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 30,
    paddingHorizontal: 10,
    borderRadius: tokens.owner.controls.radius,
    alignSelf: 'flex-start',
  },
  promoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  promoInput: {
    flex: 1,
    minHeight: 34,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    paddingHorizontal: 10,
    fontSize: 12.5,
  },
  promoApply: {
    minHeight: 34,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    justifyContent: 'center',
    alignItems: 'center',
  },
  foot: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 6,
    borderTopWidth: 1,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  totalLabel: { fontSize: 15, lineHeight: 20 },
  totalValue: { fontSize: 16, lineHeight: 21 },
  num: { fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', gap: 6, marginTop: 2 },
  actionBtn: { paddingHorizontal: 10 },
  flex: { flex: 1 },
});
