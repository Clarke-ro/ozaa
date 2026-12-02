import { Linking, Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ModalSheet } from '../../kit';
import { receiptText, type ReceiptWords } from '../../pos/receiptText';
import { ticketHtml } from '../orders/orderTicket';
import type { Paid } from './ChargeSheet';

/**
 * Paid (canvas POS 3): the receipt from the order the server saved, then Print (web app),
 * Share on WhatsApp and New order. A counter order has no customer details, so the shared text
 * carries none.
 */
export function ReceiptSheet({
  paid,
  venue,
  tin,
  currency,
  timeZone,
  onNext,
}: {
  paid: Paid;
  venue: string;
  tin: string | null;
  currency: string;
  timeZone: string;
  onNext: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { order, tenderedPesewas } = paid;
  const methodName = t(`ownerOrders.method.${paid.method}`);
  const words: ReceiptWords = {
    tin: (value) => t('ownerPos.tin', { tin: value }),
    order: (number, when) => t('ownerPos.receiptOrder', { number, when }),
    total: t('ownerPos.total'),
    change: t('ownerPos.receiptChange'),
    paidBy: (method) => t('ownerPos.paidBy', { method }),
    footer: t('ownerPos.thanks'),
  };
  const text = receiptText({
    venue,
    tin,
    order,
    method: methodName,
    tenderedPesewas,
    currency,
    timeZone,
    words,
  });
  const lines = text.split('\n');
  const change = tenderedPesewas === null ? null : tenderedPesewas - order.totalPesewas;
  const money = (v: number) => formatMoney(pesewas(v), currency);
  const canPrint = Platform.OS === 'web' && typeof window !== 'undefined';

  const print = () => {
    // The receipt in the same 80 mm page as a kitchen ticket. Line 2 (or 3 with a TIN) of the
    // text is "Order #31 · 2 Dec 2026, 12:40".
    const html = ticketHtml({
      title: venue,
      placed: lines.slice(1, tin ? 3 : 2).join(' · '),
      lines: order.lines.map((l) => ({
        qty: l.quantity,
        name: l.name,
        extras: (l.modifiers ?? []).map((m) => m.name),
        price: money(l.totalPesewas),
      })),
      sums: [
        { label: words.total, value: money(order.totalPesewas), strong: true },
        ...(tenderedPesewas === null || change === null
          ? [{ label: words.paidBy(methodName), value: '' }]
          : [
              { label: methodName, value: money(tenderedPesewas) },
              { label: words.change, value: money(change) },
            ]),
      ],
      footer: words.footer,
    });
    const win = window.open('', '_blank', 'width=420,height=640');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  };
  const share = () => void Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`);

  return (
    <ModalSheet
      visible
      onClose={onNext}
      maxWidth={520}
      title={t('ownerPos.paidTitle', { number: order.number })}
      subtitle={
        change === null
          ? t('ownerPos.paidBy', { method: methodName })
          : t('ownerPos.paidCash', { change: money(change) })
      }
      footer={<Button label={t('ownerPos.newOrder')} style={styles.flex} onPress={onNext} />}
    >
      <View accessibilityLabel={text} style={[styles.receipt, { borderColor: theme.line }]}>
        {lines.map((line, i) => (
          <Text key={i} variant={i === 0 ? 'body-strong' : 'body'} selectable>
            {line || ' '}
          </Text>
        ))}
      </View>
      <View style={styles.row}>
        {canPrint ? (
          <Button
            label={t('ownerPos.print')}
            tone="secondary"
            style={styles.flex}
            onPress={print}
          />
        ) : null}
        <Button label={t('ownerPos.share')} tone="secondary" style={styles.flex} onPress={share} />
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  receipt: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 16,
    padding: tokens.space[5],
    gap: 2,
  },
  row: { flexDirection: 'row', gap: tokens.space[2] },
});
