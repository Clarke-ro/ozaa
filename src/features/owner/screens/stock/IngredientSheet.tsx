import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Hash, Package } from 'lucide-react-native';
import { api } from '@/lib/api';
import { toMessageKey } from '@/lib/api/errors';
import type { Ingredient, StockUnit } from '@/lib/api/types';
import { Button } from '@/ui/Button';
import { ownerKeys } from '../../data/keys';
import { Chips, Field, ModalSheet, SectionLabel, toast } from '../../kit';
import { amountText, parseAmount } from '../../stock/amount';
import { useStockWords } from './useStockWords';

const UNITS: StockUnit[] = ['kg', 'g', 'l', 'ml', 'piece'];

/**
 * Add or edit an ingredient: its name, what it's counted in, and when it counts as running low.
 * A new one can start with what is on hand; after that, on hand moves only through Change stock,
 * so every change keeps who and why.
 */
export function IngredientSheet({
  venueId,
  item,
  onClose,
}: {
  venueId: string;
  /** Null to add a new ingredient. */
  item: Ingredient | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const words = useStockWords();
  const [name, setName] = useState(item?.name ?? '');
  const [unit, setUnit] = useState<StockUnit>(item?.unit ?? 'kg');
  const [onHand, setOnHand] = useState('');
  const [lowAt, setLowAt] = useState(item?.lowAt != null ? amountText(item.lowAt) : '');
  const [tried, setTried] = useState(false);

  const nameOk = name.trim().length > 0;
  const onHandValue = onHand.trim() ? parseAmount(onHand) : 0;
  const lowAtValue = lowAt.trim() ? parseAmount(lowAt) : null;
  const lowAtOk = !lowAt.trim() || lowAtValue !== null;
  const ok = nameOk && onHandValue !== null && lowAtOk;

  const save = useMutation({
    mutationFn: () =>
      item
        ? api.ownerUpdateIngredient(venueId, item.id, {
            name: name.trim(),
            unit,
            lowAt: lowAtValue,
          })
        : api.ownerCreateIngredient(venueId, {
            name: name.trim(),
            unit,
            onHand: onHandValue ?? 0,
            lowAt: lowAtValue,
          }),
    onSuccess: () => {
      toast.success(t('ownerStock.sheet.saved'));
      void client.invalidateQueries({ queryKey: ownerKeys.stock(venueId) });
      onClose();
    },
    onError: (error) => toast.error(t(toMessageKey(error))),
  });

  return (
    <ModalSheet
      visible
      onClose={onClose}
      maxWidth={520}
      title={
        item ? t('ownerStock.sheet.editTitle', { name: item.name }) : t('ownerStock.sheet.newTitle')
      }
      footer={
        <Button
          label={t('ownerStock.sheet.save')}
          style={styles.flex}
          loading={save.isPending}
          onPress={() => {
            setTried(true);
            if (ok) save.mutate();
          }}
        />
      }
    >
      <Field
        icon={Package}
        label={t('ownerStock.sheet.name')}
        value={name}
        onChangeText={setName}
        placeholder={t('ownerStock.sheet.namePlaceholder')}
        maxLength={60}
        error={tried && !nameOk ? t('ownerStock.sheet.errName') : undefined}
      />
      <SectionLabel title={t('ownerStock.sheet.unit')} />
      <Chips
        single
        label={t('ownerStock.sheet.unit')}
        options={UNITS.map((id) => ({ id, label: words.unitName(id) }))}
        selected={[unit]}
        onChange={(ids) => setUnit(ids[0] ?? unit)}
      />
      {item ? null : (
        <Field
          icon={Hash}
          label={`${t('ownerStock.sheet.onHand')} (${words.unitName(unit)})`}
          value={onHand}
          onChangeText={setOnHand}
          placeholder="0"
          keyboardType="decimal-pad"
          error={tried && onHandValue === null ? t('ownerStock.sheet.errAmount') : undefined}
        />
      )}
      <Field
        icon={Hash}
        label={`${t('ownerStock.sheet.lowAt')} (${words.unitName(unit)})`}
        value={lowAt}
        onChangeText={setLowAt}
        hint={t('ownerStock.sheet.lowAtHint')}
        keyboardType="decimal-pad"
        error={tried && !lowAtOk ? t('ownerStock.sheet.errAmount') : undefined}
      />
    </ModalSheet>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
