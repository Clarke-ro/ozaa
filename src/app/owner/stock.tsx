import { Redirect } from 'expo-router';
import { StockScreen } from '@/features/owner/screens/stock/StockScreen';
import { STOCK_ENABLED } from '@/lib/features';

export default function Route() {
  // Stock's server comes after Clarke approves the screens; until then only the demo has it.
  if (!STOCK_ENABLED) return <Redirect href="/owner" />;
  return <StockScreen />;
}
