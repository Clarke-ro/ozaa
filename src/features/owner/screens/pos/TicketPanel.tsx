import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { StickyNote, Tag, X } from 'lucide-react-native';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';
import type { DraftLine, ManualOrderCheck } from '../../desk/manualOrder';
import { Field } from '../../kit';
import { normalizePromoCode, type CounterPromoPreview } from '../../pos/counterPromo';
import { lineCount, setLineNote, setQuantity } from '../../pos/register';
import { OrderLine } from './OrderLine';
import { OrderWhere } from './OrderWhere';

/**
 * The counter order (Register v2): takeaway or a table (with Open tab indicator), each dish with
 * − and +, an optional promo code pill with live discount, and two ways to finish: Send to
 * kitchen (they pay later) or Charge (the one filled button).
 */
export function TicketPanel({
  venueId,
  lines,
  check,
  promoCode,
  promoPreview,
  missing,
  note,
  tableCode,
  currency,
  sending,
  onLines,
  onNote,
  onTable,
  onPromoCode,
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
  note: string;
  tableCode: string | null;
  currency: string;
  /** Send to kitchen is on its way. */
  sending: boolean;
  onLines: (next: DraftLine[]) => void;
  onNote: (next: string) => void;
  onTable: (code: string | null) => void;
  onPromoCode: (code: string | null) => void;
  onSend: () => void;
  onCharge: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [promoOpen, setPromoOpen] = useState(false);
  const [draftCode, setDraftCode] = useState('');
  const netPesewas = check.ok ? promoPreview.totalPesewas : null;
  const total = netPesewas !== null ? formatMoney(pesewas(netPesewas), currency) : null;
  const discount =
    promoPreview.discountPesewas > 0
      ? formatMoney(pesewas(promoPreview.discountPesewas), currency)
      : null;
  const count = lineCount(lines);
  const empty = lines.length === 0;

  const applyCode = () => {
    const clean = normalizePromoCode(draftCode);
    if (!clean) return;
    onPromoCode(clean);
    setDraftCode('');
    setPromoOpen(false);
  };

  return (
    <View style={styles.panel}>
      <View style={styles.head}>
        <View style={styles.titleCol}>
          {titled ? (
            <Text variant="title" accessibilityRole="header">
              {t('ownerPos.order')}
            </Text>
          ) : null}
          <Text variant="caption" style={{ color: theme.muted }}>
            {t('ownerPos.itemCount', { count })}
          </Text>
        </View>
        {!empty ? (
          <PressableScale
            accessibilityRole="button"
            onPress={() => {
              onLines([]);
              onPromoCode(null);
            }}
            hitSlop={tokens.space[2]}
          >
            <Text variant="body" style={{ color: theme.muted }}>
              {t('ownerPos.clear')}
            </Text>
          </PressableScale>
        ) : null}
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
        <OrderWhere venueId={venueId} tableCode={tableCode} currency={currency} onTable={onTable} />
        {empty ? (
          <Text variant="body" style={[styles.empty, { color: theme.muted }]}>
            {t('ownerPos.empty')}
          </Text>
        ) : (
          lines.map((line) => (
            <OrderLine
              key={line.key}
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
          ))
        )}
        {!empty ? (
          <Field
            icon={StickyNote}
            label={t('ownerPos.note')}
            value={note}
            onChangeText={onNote}
            placeholder={t('ownerPos.notePlaceholder')}
            maxLength={200}
          />
        ) : null}
        {!empty ? (
          <View style={styles.promoBlock}>
            {promoCode ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('ownerPos.removePromo', { code: promoCode })}
                onPress={() => onPromoCode(null)}
                style={[styles.promoPill, { backgroundColor: theme.wash }]}
              >
                <Text variant="caption" style={{ fontWeight: '600', color: theme.text }}>
                  {discount ? `${promoCode} · −${discount}` : promoCode}
                </Text>
                <X size={14} color={theme.muted} strokeWidth={2} />
              </Pressable>
            ) : promoOpen ? (
              <View style={styles.promoRow}>
                <TextField
                  accessibilityLabel={t('ownerPos.promoCode')}
                  value={draftCode}
                  onChangeText={(text) =>
                    setDraftCode(text.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                  }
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
                  <Text variant="caption" style={{ fontWeight: '600' }}>
                    {t('ownerPos.applyPromo')}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('ownerPos.addPromo')}
                onPress={() => setPromoOpen(true)}
                style={styles.promoTrigger}
              >
                <Tag size={14} color={theme.muted} strokeWidth={2} />
                <Text variant="caption" style={{ color: theme.muted }}>
                  {t('ownerPos.addPromo')}
                </Text>
              </Pressable>
            )}
            {promoPreview.invalidCode ? (
              <Text variant="caption" style={{ color: theme.error }}>
                {t('ownerPos.promoInvalid')}
              </Text>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      <View style={[styles.foot, { borderTopColor: theme.line }]}>
        {discount ? (
          <View style={styles.discountRow}>
            <Text variant="body" style={{ color: theme.muted }}>
              {t('ownerPos.discount')}
            </Text>
            <Text variant="body" style={{ color: theme.muted }}>
              −{discount}
            </Text>
          </View>
        ) : null}
        <View style={styles.total}>
          <Text variant="title">{t('ownerPos.total')}</Text>
          <Text variant="title">{total ?? formatMoney(pesewas(0), currency)}</Text>
        </View>
        <Text variant="caption" style={{ color: theme.meta }}>
          {t('ownerPos.estimate')}
        </Text>
        <View style={styles.actions}>
          <Button
            tone="secondary"
            label={t('ownerPos.send')}
            accessibilityHint={t('ownerPos.sendHint')}
            disabled={empty}
            loading={sending}
            onPress={onSend}
            style={styles.flex}
          />
          <Button
            label={total ? t('ownerPos.charge', { total }) : t('ownerPos.chargeEmpty')}
            disabled={empty || sending}
            onPress={onCharge}
            style={styles.flex}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Sized to the order on wide screens (the aside has a max height), filling the phone's sheet.
  panel: { flexGrow: 1, flexShrink: 1, minHeight: 0 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: tokens.space[5],
    paddingTop: tokens.space[5],
    paddingBottom: tokens.space[3],
  },
  titleCol: { gap: 2 },
  flex: { flex: 1 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: {
    paddingHorizontal: tokens.space[5],
    paddingBottom: tokens.space[4],
    gap: tokens.space[3],
  },
  empty: { paddingVertical: tokens.space[8], textAlign: 'center' },
  promoBlock: { gap: 6 },
  promoTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    alignSelf: 'flex-start',
  },
  promoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 40,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.full,
    alignSelf: 'flex-start',
  },
  promoRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  promoInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: tokens.radius.sm,
    paddingHorizontal: tokens.space[3],
    fontSize: 14,
  },
  promoApply: {
    minHeight: 44,
    paddingHorizontal: tokens.space[3],
    borderWidth: 1,
    borderRadius: tokens.radius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  foot: { padding: tokens.space[5], gap: tokens.space[2], borderTopWidth: 1 },
  discountRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  total: { flexDirection: 'row', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', gap: tokens.space[2], marginTop: tokens.space[1] },
});
