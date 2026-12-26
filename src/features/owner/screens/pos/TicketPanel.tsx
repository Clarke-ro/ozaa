import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MoreVertical, ReceiptText, Tag } from 'lucide-react-native';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import type { DraftLine } from '../../desk/manualOrder';
import { AnchoredMenu, useAnchoredMenu } from '../../kit/AnchoredMenu';
import { normalizePromoCode, type CounterPromoPreview } from '../../pos/counterPromo';
import { setLineNote, setQuantity } from '../../pos/register';
import type { SaleTotals } from '../../pos/saleTotals';
import { CurrentSaleLine } from './CurrentSaleLine';
import { SaleTotalsBlock } from './SaleTotalsBlock';
import { TicketPromoSection } from './TicketPromoSection';

/**
 * The left-hand "Current Sale" card matching the Register reference layout:
 * header ("Current Sale" + ⋮ promo menu), clean item rows, "+ Add Note" (+ promo on phones),
 * Subtotal + optional discount / Ghana E-VAT tax lines + bold Total, and Clear Cart / Pay CTA row.
 * Zero order-type, table, delivery, or payment selectors live here — those open after clicking Pay.
 */
export function TicketPanel({
  lines,
  totals,
  pricesIncludeTax,
  promoCode,
  promoPreview,
  missing,
  note,
  currency,
  onLines,
  onNote,
  onPromoCode,
  onClear,
  onPay,
  titled = true,
  compact = false,
  locked = false,
}: {
  /** False inside the phone's full-screen sheet, which already renders a title bar & padding. */
  titled?: boolean;
  /** True on tablets (< 1200px) and phones so line rows stack cleanly without crushing dish names. */
  compact?: boolean;
  /** True once an order has been created on the server and is waiting on payment completion. */
  locked?: boolean;
  lines: DraftLine[];
  totals: SaleTotals;
  pricesIncludeTax: boolean;
  promoCode: string | null;
  promoPreview: CounterPromoPreview;
  /** The required modifier choice staff still have to pick after clicking Pay. */
  missing: { key: string; group: string } | null;
  note: string;
  currency: string;
  onLines: (next: DraftLine[]) => void;
  onNote: (next: string) => void;
  onPromoCode: (code: string | null) => void;
  onClear: () => void;
  onPay: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { anchor, at, open, close } = useAnchoredMenu();
  const [noteOpen, setNoteOpen] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [draftCode, setDraftCode] = useState('');

  const empty = lines.length === 0;
  const clearDisabled = empty || locked;
  const money = (amount: number) => formatMoney(pesewas(amount), currency);
  const totalFormatted = money(totals.totalPesewas);
  const discountFormatted =
    totals.discountPesewas > 0 ? money(totals.discountPesewas) : null;

  const applyCode = () => {
    const clean = normalizePromoCode(draftCode);
    if (!clean) return;
    onPromoCode(clean);
    setDraftCode('');
    setPromoOpen(false);
  };

  return (
    <View style={styles.panel} testID="pos-current-sale">
      {titled ? (
        <View style={[styles.head, { borderBottomColor: theme.line }]}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: theme.text, fontFamily: theme.fonts.strong }]}
          >
            {t('ownerPos.currentSale')}
          </Text>
          <Pressable
            ref={anchor}
            accessibilityRole="button"
            accessibilityLabel={t('ownerPos.moreOptions')}
            aria-expanded={at !== null}
            disabled={locked}
            onPress={open}
            style={({ pressed }) => [styles.menuBtn, pressed && { backgroundColor: theme.wash }]}
          >
            <MoreVertical size={18} color={theme.muted} strokeWidth={2} />
          </Pressable>
          <AnchoredMenu at={at} onClose={close} label={t('ownerPos.closeMenu')} width={208}>
            <Pressable
              accessibilityRole="menuitem"
              accessibilityLabel={
                promoCode
                  ? t('ownerPos.removePromo', { code: promoCode })
                  : t('ownerPos.addPromo')
              }
              onPress={() => {
                close();
                if (promoCode) {
                  onPromoCode(null);
                  setPromoOpen(false);
                } else {
                  setPromoOpen(true);
                }
              }}
              style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: theme.wash }]}
            >
              <Tag size={16} color={theme.text} strokeWidth={2} />
              <Text variant="body" style={{ color: theme.text }} numberOfLines={1}>
                {promoCode
                  ? t('ownerPos.removePromo', { code: promoCode })
                  : t('ownerPos.addPromo')}
              </Text>
            </Pressable>
          </AnchoredMenu>
        </View>
      ) : null}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          titled ? styles.scrollContent : styles.scrollContentSheet,
          empty && styles.scrollEmpty,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator
      >
        {empty ? (
          <View style={styles.emptyWrap}>
            <View style={[styles.emptyIcon, { backgroundColor: theme.wash }]}>
              <ReceiptText size={22} color={theme.meta} strokeWidth={1.8} />
            </View>
            <Text variant="body" style={[styles.emptyText, { color: theme.muted }]}>
              {t('ownerPos.empty')}
            </Text>
          </View>
        ) : (
          <>
            {lines.map((line, idx) => (
              <View
                key={line.key}
                style={
                  idx > 0
                    ? { borderTopColor: theme.line, borderTopWidth: StyleSheet.hairlineWidth }
                    : undefined
                }
              >
                <CurrentSaleLine
                  line={line}
                  currency={currency}
                  missing={missing?.key === line.key ? missing.group : null}
                  compact={compact || !titled}
                  locked={locked}
                  onChange={(next) =>
                    onLines(
                      next.quantity <= 0
                        ? setQuantity(lines, line.key, 0)
                        : lines.map((l) => (l.key === line.key ? next : l)),
                    )
                  }
                  onRemove={() => onLines(setQuantity(lines, line.key, 0))}
                  onNote={(text) => onLines(setLineNote(lines, line.key, text))}
                />
              </View>
            ))}

            <TicketPromoSection
              note={note}
              noteOpen={noteOpen}
              promoCode={promoCode}
              promoOpen={promoOpen}
              draftCode={draftCode}
              discountFormatted={discountFormatted}
              invalidCode={promoPreview.invalidCode}
              showPromoButton={!titled}
              locked={locked}
              onOpenNote={() => setNoteOpen(true)}
              onNote={onNote}
              onOpenPromo={() => setPromoOpen(true)}
              onDraftCode={setDraftCode}
              onApplyCode={applyCode}
              onRemovePromo={() => onPromoCode(null)}
            />
          </>
        )}
      </ScrollView>

      <View style={[titled ? styles.foot : styles.footSheet, { borderTopColor: theme.line }]}>
        <SaleTotalsBlock
          totals={totals}
          pricesIncludeTax={pricesIncludeTax}
          currency={currency}
        />

        <View style={styles.actions}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={t('ownerPos.clearCart')}
            aria-disabled={clearDisabled}
            disabled={clearDisabled}
            onPress={() => {
              onClear();
              setNoteOpen(false);
              setPromoOpen(false);
              setDraftCode('');
            }}
            style={({ pressed }) => [
              styles.clearBtn,
              {
                backgroundColor: pressed ? theme.line : theme.wash,
                borderColor: theme.line,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.clearLabel,
                {
                  color: clearDisabled ? theme.meta : theme.text,
                  fontFamily: theme.fonts.strong,
                },
              ]}
            >
              {t('ownerPos.clearCart')}
            </Text>
          </PressableScale>

          <Button
            label={empty ? t('ownerPos.payEmpty') : t('ownerPos.pay', { total: totalFormatted })}
            disabled={empty}
            onPress={onPay}
            style={styles.payBtn}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, minHeight: 0 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 16, lineHeight: 22 },
  menuBtn: {
    width: 32,
    height: 32,
    borderRadius: tokens.owner.controls.radius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    minHeight: tokens.touchTarget,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.sm,
  },
  scroll: { flex: 1, minHeight: 0 },
  scrollContent: { paddingHorizontal: 18, paddingVertical: 6 },
  scrollContentSheet: { paddingVertical: 6 },
  scrollEmpty: { flexGrow: 1, justifyContent: 'center' },
  emptyWrap: { alignItems: 'center', paddingVertical: tokens.space[10], gap: tokens.space[3] },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { textAlign: 'center', fontSize: 14 },
  foot: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footSheet: {
    paddingTop: 14,
    paddingBottom: 4,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  clearBtn: {
    flex: 1,
    minWidth: 96,
    minHeight: tokens.owner.controls.height,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  clearLabel: { fontSize: 14, lineHeight: 18 },
  payBtn: { flex: 2 },
});
