import { DEFAULT_CURRENCY, formatMoney } from '@/lib/money';
import { pesewas } from '@/lib/brand';
import { Text } from './Text';

export function PriceText({
  amount,
  currency = DEFAULT_CURRENCY,
  size = 'body',
  color,
}: {
  amount: number;
  currency?: string;
  size?: 'body' | 'title';
  color?: string;
}) {
  return (
    <Text
      variant={size === 'title' ? 'title' : 'body-strong'}
      style={[{ fontVariant: ['tabular-nums'] }, color ? { color } : null]}
    >
      {formatMoney(pesewas(amount), currency)}
    </Text>
  );
}
