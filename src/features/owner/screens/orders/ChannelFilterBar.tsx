import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Bike, Globe, QrCode, Store, type LucideIcon } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { LIVE_CHANNEL_FILTERS, type LiveChannelFilter } from './liveOrderFilter';

const CHANNEL_ICONS: Partial<Record<LiveChannelFilter, LucideIcon>> = {
  table: QrCode,
  counter: Store,
  online: Globe,
  chowdeck: Bike,
};

/**
 * Unified multi-channel filter bar for live Orders (All, Table QR, Counter, Online, Chowdeck).
 * Uses crisp 8 px corners (never pill-shaped) with Lucide channel icons so staff can slice the
 * live board by source in one tap.
 */
export function ChannelFilterBar({
  value,
  onChange,
}: {
  value: LiveChannelFilter;
  onChange: (next: LiveChannelFilter) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('ownerOrders.channelFilter.label')}
    >
      {LIVE_CHANNEL_FILTERS.map((id) => {
        const active = value === id;
        const Icon = CHANNEL_ICONS[id];
        const label = t(`ownerOrders.channelFilter.${id}`);
        const ink = active ? theme.surface : theme.text;
        return (
          <PressableScale
            key={id}
            accessibilityRole="radio"
            aria-checked={active}
            accessibilityState={{ checked: active }}
            accessibilityLabel={label}
            onPress={() => onChange(id)}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: active ? theme.text : theme.surface,
                borderColor: active ? theme.text : theme.line,
              },
              pressed && !active && { backgroundColor: theme.wash },
            ]}
          >
            {Icon ? <Icon size={14} color={ink} strokeWidth={2} /> : null}
            <View>
              <Text
                style={[
                  styles.label,
                  {
                    color: ink,
                    fontFamily: active ? theme.fonts.strong : theme.fonts.regular,
                  },
                ]}
              >
                {label}
              </Text>
            </View>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingVertical: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
  },
});
