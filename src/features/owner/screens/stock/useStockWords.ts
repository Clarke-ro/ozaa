import { useTranslation } from 'react-i18next';
import type { StockLevel, StockUnit } from '@/lib/api/types';
import type { StatusTone } from '@/theme/palette';
import { amountText } from '../../stock/amount';

/** In stock green, running low amber, out red (canvas Stock page). */
export const LEVEL_TONE: Record<StockLevel, StatusTone> = {
  in_stock: 'success',
  low: 'bill',
  out: 'alert',
};

/** "18 kg", "1 piece", "3 pieces": an amount with its unit, from the copy file. */
export function useStockWords() {
  const { t } = useTranslation();
  const amount = (value: number, unit: StockUnit) =>
    unit === 'piece'
      ? t('ownerStock.unit.piece', { amount: amountText(value), count: value === 1 ? 1 : 2 })
      : t(`ownerStock.unit.${unit}`, { amount: amountText(value) });
  return { amount, unitName: (unit: StockUnit) => t(`ownerStock.unitName.${unit}`) };
}
