import { useTranslation } from 'react-i18next';
import { Bike, Globe, QrCode, Store, type LucideIcon } from 'lucide-react-native';
import { DELIVERY_APPS_ENABLED } from '@/lib/features';
import { FilterChipBar } from '../../kit';
import { LIVE_CHANNEL_FILTERS, type LiveChannelFilter } from './liveOrderFilter';

const CHANNEL_ICONS: Partial<Record<LiveChannelFilter, LucideIcon>> = {
  table: QrCode,
  counter: Store,
  online: Globe,
  chowdeck: Bike,
};

const VISIBLE_FILTERS = DELIVERY_APPS_ENABLED
  ? LIVE_CHANNEL_FILTERS
  : LIVE_CHANNEL_FILTERS.filter((id) => id !== 'chowdeck');

/**
 * Unified multi-channel filter bar for live Orders (All, Table QR, Counter, Online, plus Chowdeck
 * when delivery apps are enabled), built on the shared owner FilterChipBar.
 */
export function ChannelFilterBar({
  value,
  onChange,
}: {
  value: LiveChannelFilter;
  onChange: (next: LiveChannelFilter) => void;
}) {
  const { t } = useTranslation();

  return (
    <FilterChipBar<LiveChannelFilter>
      role="radio"
      label={t('ownerOrders.channelFilter.label')}
      value={value}
      onChange={onChange}
      options={VISIBLE_FILTERS.map((id) => ({
        id,
        label: t(`ownerOrders.channelFilter.${id}`),
        icon: CHANNEL_ICONS[id],
      }))}
    />
  );
}
