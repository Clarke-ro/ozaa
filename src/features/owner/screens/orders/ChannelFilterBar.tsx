import { useTranslation } from 'react-i18next';
import { Bike, Globe, QrCode, Store, type LucideIcon } from 'lucide-react-native';
import { FilterChipBar } from '../../kit';
import { LIVE_CHANNEL_FILTERS, type LiveChannelFilter } from './liveOrderFilter';

const CHANNEL_ICONS: Partial<Record<LiveChannelFilter, LucideIcon>> = {
  table: QrCode,
  counter: Store,
  online: Globe,
  chowdeck: Bike,
};

/**
 * Unified multi-channel filter bar for live Orders (All, Table QR, Counter, Online, Chowdeck),
 * built on the shared owner FilterChipBar.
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
      options={LIVE_CHANNEL_FILTERS.map((id) => ({
        id,
        label: t(`ownerOrders.channelFilter.${id}`),
        icon: CHANNEL_ICONS[id],
      }))}
    />
  );
}
