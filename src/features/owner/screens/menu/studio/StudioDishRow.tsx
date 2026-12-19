import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { UtensilsCrossed } from 'lucide-react-native';
import type { MenuItem } from '@/lib/api/types';
import { photoBadgeOf } from '@/lib/menuImport/photoStudioRules';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { fontFamily, useTheme } from '@/ui/theme';
import { ToneTag } from '../../../kit';

/** One selectable dish row inside Photo Studio with thumbnail, photo state badge, and quick action. */
export function StudioDishRow({
  item,
  sectionName,
  selected,
  busy,
  onSelect,
  onQuickAction,
}: {
  item: MenuItem;
  sectionName: string;
  selected: boolean;
  busy: boolean;
  onSelect: () => void;
  onQuickAction: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const badge = photoBadgeOf(item.photo);
  const cutout = Boolean(item.photo?.cutout);

  const tone =
    badge === 'retouched'
      ? 'success'
      : badge === 'cutout'
        ? 'info'
        : badge === 'sample'
          ? 'order'
          : 'bill';

  const actionLabel =
    badge === 'original'
      ? t('ownerMenu.studio.cleanOne')
      : badge === 'cutout'
        ? t('ownerMenu.studio.retouchOne')
        : badge === 'retouched' || badge === 'sample'
          ? t('ownerMenu.studio.revertOne')
          : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onSelect}
      style={[
        styles.row,
        {
          borderColor: selected ? theme.text : theme.line,
          backgroundColor: selected ? theme.wash : theme.white,
        },
      ]}
    >
      <View
        style={[
          styles.thumb,
          { backgroundColor: cutout ? theme.white : theme.wash, borderColor: theme.line },
        ]}
      >
        {item.photo ? (
          <VenueImage
            url={item.photo.url}
            alt={item.name.en}
            transparent={cutout}
            fit={cutout ? 'contain' : 'cover'}
            style={styles.thumbImg}
          />
        ) : (
          <UtensilsCrossed size={18} color={theme.meta} />
        )}
      </View>

      <View style={styles.body}>
        <Text variant="body-strong" numberOfLines={1}>
          {item.name.en}
        </Text>
        <View style={styles.meta}>
          <Text variant="caption" numberOfLines={1} style={{ color: theme.muted }}>
            {sectionName}
          </Text>
          <ToneTag label={t(`ownerMenu.studio.badge.${badge}`)} tone={tone} />
        </View>
      </View>

      {actionLabel ? (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={(e) => {
            e.stopPropagation?.();
            onQuickAction();
          }}
          style={[styles.quickBtn, { borderColor: theme.line, backgroundColor: theme.white }]}
        >
          <Text variant="caption" style={[styles.quickText, { color: theme.text }]}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    padding: tokens.space[3],
    borderRadius: 10,
    borderWidth: 1,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: { width: '100%', height: '100%' },
  body: { flex: 1, gap: 4, minWidth: 0 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  quickBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  quickText: { fontFamily: fontFamily.strong },
});
