import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Hash, StickyNote } from 'lucide-react-native';
import { api } from '@/lib/api';
import type { Ingredient, StockChange } from '@/lib/api/types';
import { applyChange, stockLevel } from '@/lib/stock';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { Field, ModalSheet, toast } from '../../kit';
import { amountText, parseAmount } from '../../stock/amount';
import { useStockWords } from './useStockWords';

type Kind = 'delivery' | 'waste' | 'count';

/**
 * Change stock (canvas Stock 2): a delivery adds, waste takes away, a count sets what is there.
 * It previews the result, lists recent changes with who made them, and saves once per sheet
 * (a retry after a dropped connection doesn't record it twice). Kitchen staff get waste and
 * count only (`kinds`).
 */
export function ChangeStockSheet({
  venueId,
  item,
  kinds,
  onClose,
}: {
  venueId: string;
  item: Ingredient;
  kinds: Kind[];
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const client = useQueryClient();
  const words = useStockWords();
  const [kind, setKind] = useState<Kind>(kinds[0] ?? 'count');
  const [amountTextValue, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const [key] = useState(() => Crypto.randomUUID());
  const changes = useQuery({
    queryKey: ownerKeys.stockChanges(venueId, item.id),
    queryFn: () => api.ownerListStockChanges(venueId, item.id),
  });

  const amount = parseAmount(amountTextValue);
  const after = amount === null ? null : applyChange(item.onHand, kind, amount);
  const save = useMutation({
    mutationFn: () =>
      api.ownerAddStockChange(
        venueId,
        item.id,
        { kind, amount: amount ?? 0, note: note.trim() || undefined },
        { idempotencyKey: key },
      ),
    onSuccess: () => {
      toast.success(t('ownerStock.changeSheet.saved'));
      void client.invalidateQueries({ queryKey: ownerKeys.stock(venueId) });
      onClose();
    },
    onError: () => toast.error(t('ownerStock.changeSheet.failed')),
  });

  const lead =
    item.lowAt === null
      ? t('ownerStock.changeSheet.lead', { onHand: words.amount(item.onHand, item.unit) })
      : t('ownerStock.changeSheet.leadLow', {
          onHand: words.amount(item.onHand, item.unit),
          lowAt: amountText(item.lowAt),
        });
  const changeLine = (c: StockChange) => {
    const sign = c.delta > 0 ? '+' : c.delta < 0 ? '−' : '';
    const what = `${sign}${amountText(Math.abs(c.delta))} ${t(`ownerStock.changeSheet.kind.${c.kind}`)}`;
    if (c.orderNumber !== null)
      return t('ownerStock.changeSheet.order', { what, number: c.orderNumber });
    return c.byName ? t('ownerStock.changeSheet.byWho', { what, who: c.byName }) : what;
  };

  return (
    <ModalSheet
      visible
      onClose={onClose}
      maxWidth={560}
      title={item.name}
      subtitle={lead}
      footer={
        <Button
          label={t('ownerStock.changeSheet.save')}
          style={styles.flex}
          loading={save.isPending}
          onPress={() => {
            setTried(true);
            if (amount !== null) save.mutate();
          }}
        />
      }
    >
      <Text variant="body-strong">{t('ownerStock.changeSheet.what')}</Text>
      <View style={styles.kinds} accessibilityRole="radiogroup">
        {kinds.map((k) => {
          const on = k === kind;
          return (
            <Pressable
              key={k}
              accessibilityRole="radio"
              aria-checked={on}
              onPress={() => setKind(k)}
              style={[
                styles.kind,
                { borderColor: on ? theme.text : theme.line, borderWidth: on ? 2 : 1 },
              ]}
            >
              <Text variant={on ? 'body-strong' : 'body'}>{t(`ownerStock.changeSheet.${k}`)}</Text>
              <Text variant="caption" style={{ color: theme.muted }}>
                {t(`ownerStock.changeSheet.${k}Hint`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Field
        icon={Hash}
        label={`${t(`ownerStock.changeSheet.amount_${kind}`)} (${words.unitName(item.unit)})`}
        value={amountTextValue}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        error={tried && amount === null ? t('ownerStock.sheet.errAmount') : undefined}
      />
      <Field
        icon={StickyNote}
        label={t('ownerStock.changeSheet.note')}
        value={note}
        onChangeText={setNote}
        placeholder={t('ownerStock.changeSheet.notePlaceholder')}
        maxLength={200}
      />
      {after !== null ? (
        <View style={[styles.after, { backgroundColor: theme.wash }]}>
          <Text variant="body">{t('ownerStock.changeSheet.after')}</Text>
          <Text variant="body-strong">
            {words.amount(after, item.unit)} ·{' '}
            {t(`ownerStock.level.${stockLevel(after, item.lowAt)}`)}
          </Text>
        </View>
      ) : null}
      <Text variant="caption" style={{ color: theme.muted }}>
        {t('ownerStock.changeSheet.recent')}
      </Text>
      {(changes.data?.items ?? []).length === 0 ? (
        <Text variant="caption" style={{ color: theme.meta }}>
          {t('ownerStock.changeSheet.noChanges')}
        </Text>
      ) : (
        (changes.data?.items ?? []).slice(0, 5).map((c) => (
          <View key={c.id} style={styles.change}>
            <Text variant="caption">{changeLine(c)}</Text>
            <Text variant="caption" style={{ color: theme.muted }}>
              {new Date(c.createdAt).toLocaleString(undefined, {
                weekday: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
        ))
      )}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  kind: {
    flexGrow: 1,
    flexBasis: '30%',
    minHeight: 64,
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: tokens.space[3],
    borderRadius: 14,
  },
  after: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: tokens.space[4],
    borderRadius: 14,
  },
  change: { flexDirection: 'row', justifyContent: 'space-between', gap: tokens.space[2] },
});
