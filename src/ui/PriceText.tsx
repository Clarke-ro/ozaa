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
  size?: 'compact' | 'body' | 'title';
  color?: string;
}) {
  return (
    <Text
      variant={size === 'title' ? 'title' : size === 'compact' ? 'caption' : 'body-strong'}
      numberOfLines={1}
      style={[
        { fontVariant: ['tabular-nums'] },
        size === 'compact' && { fontSize: 11.5, lineHeight: 15, fontWeight: '700' },
        color ? { color } : null,
      ]}
    >
      {formatMoney(pesewas(amount), currency)}
    </Text>
  );
}
