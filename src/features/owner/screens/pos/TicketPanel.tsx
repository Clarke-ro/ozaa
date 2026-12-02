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
import { PickDishRow } from '../orders/PickDishRow';
import { setQuantity } from '../../pos/register';

/**
 * The counter order (canvas POS 1): each dish with − and +, its add-on choices when it has any
 * (the same row as Create order), a note, the estimated total and one Charge button. The total
 * is the register's estimate; the server prices the order when it is charged.
 */
export function TicketPanel({
  lines,
  check,
  missing,
  note,
  currency,
  onLines,
  onNote,
  onCharge,
  titled = true,
}: {
  /** False inside the phone's sheet, which already shows "Counter order" as its title. */
  titled?: boolean;
  lines: DraftLine[];
  check: ManualOrderCheck;
  /** The required choice staff still have to pick, after Charge found it missing. */
  missing: { key: string; group: string } | null;
  note: string;
  currency: string;
  onLines: (next: DraftLine[]) => void;
  onNote: (next: string) => void;
  onCharge: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const total = check.ok ? formatMoney(pesewas(check.estimatePesewas), currency) : null;
  return (
    <View style={styles.panel}>
      <View style={styles.head}>
        {titled ? (
          <Text variant="title" accessibilityRole="header">
            {t('ownerPos.order')}
          </Text>
        ) : (
          <View />
        )}
        {lines.length > 0 ? (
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
      <ScrollView style={styles.flex} contentContainerStyle={styles.body}>
        {lines.length === 0 ? (
          <Text variant="body" style={[styles.empty, { color: theme.muted }]}>
            {t('ownerPos.empty')}
          </Text>
        ) : (
          lines.map((line) => (
            <PickDishRow
              key={line.key}
              item={line.item}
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
            />
          ))
        )}
        {lines.length > 0 ? (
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
        <Button
          label={total ? t('ownerPos.charge', { total }) : t('ownerPos.empty')}
          disabled={lines.length === 0}
          onPress={onCharge}
        />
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
    paddingHorizontal: tokens.space[5],
    paddingTop: tokens.space[5],
    paddingBottom: tokens.space[2],
  },
  flex: { flex: 1 },
  body: {
    paddingHorizontal: tokens.space[5],
    paddingBottom: tokens.space[4],
    gap: tokens.space[2],
  },
  empty: { paddingVertical: tokens.space[8], textAlign: 'center' },
  foot: { padding: tokens.space[5], gap: tokens.space[2], borderTopWidth: 1 },
  total: { flexDirection: 'row', justifyContent: 'space-between' },
});
