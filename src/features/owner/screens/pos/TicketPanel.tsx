import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import type { DraftLine, ManualOrderCheck } from '../../desk/manualOrder';
import { Field } from '../../kit';
import { lineCount, setLineNote, setQuantity } from '../../pos/register';
import { OrderLine } from './OrderLine';
import { OrderWhere } from './OrderWhere';

/**
 * The counter order (Register v2): takeaway or a table, each dish with − and +, its choices and
 * its own note, a note for the whole order, the estimated total, and two ways to finish: Send to
 * kitchen (they pay later, on Orders) or Charge. Charge is the one filled button (brand.md).
 * The total is the register's estimate; the server prices the order when it is sent.
 */
export function TicketPanel({
  venueId,
  lines,
  check,
  missing,
  note,
  tableCode,
  currency,
  sending,
  onLines,
  onNote,
  onTable,
  onSend,
  onCharge,
  titled = true,
}: {
  venueId: string;
  /** False inside the phone's sheet, which already shows the title. */
  titled?: boolean;
  lines: DraftLine[];
  check: ManualOrderCheck;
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
  onSend: () => void;
  onCharge: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const total = check.ok ? formatMoney(pesewas(check.estimatePesewas), currency) : null;
  const count = lineCount(lines);
  const empty = lines.length === 0;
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
            onPress={() => onLines([])}
            hitSlop={tokens.space[2]}
          >
            <Text variant="body" style={{ color: theme.muted }}>
              {t('ownerPos.clear')}
            </Text>
          </PressableScale>
        ) : null}
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
        <OrderWhere venueId={venueId} tableCode={tableCode} onTable={onTable} />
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
            label={t('ownerPos.note')}
            value={note}
            onChangeText={onNote}
            placeholder={t('ownerPos.notePlaceholder')}
            maxLength={200}
          />
        ) : null}
      </ScrollView>
      <View style={[styles.foot, { borderTopColor: theme.line }]}>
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
  foot: { padding: tokens.space[5], gap: tokens.space[2], borderTopWidth: 1 },
  total: { flexDirection: 'row', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', gap: tokens.space[2], marginTop: tokens.space[1] },
});
