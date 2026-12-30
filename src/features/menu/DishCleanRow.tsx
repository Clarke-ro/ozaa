import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus, UtensilsCrossed } from 'lucide-react-native';
import type { MenuItem } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { useTheme } from '@/ui/theme';
import { DishPrice } from './DishPrice';
import { dishNote } from './dishNote';
import { priceFrom } from './guestMenu';

/**
 * Clean List menu template row: square thumbnail on the left, bold dish name and two-line
 * description in the center, and right-aligned accent price (plus quick-add button when ordering
 * is enabled). Works cleanly at 1 column on phones and 2 columns on desktop web.
 */
export function DishCleanRow({
  item,
  currency,
  onOpen,
  onAdd,
  back = null,
}: {
  item: MenuItem;
  currency: string;
  onOpen: () => void;
  onAdd: (() => void) | null;
  back?: string | null;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const note = dishNote(item, back, t);
  const off = !item.available;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.line },
        off && styles.dimCard,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={note?.off ? `${item.name.en}, ${note.label}` : item.name.en}
        onPress={onOpen}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <View style={[styles.thumb, { backgroundColor: theme.wash }]}>
          {item.photo ? (
            <VenueImage
              url={item.photo.url}
              alt={item.photo.alt ?? item.name.en}
              blurhash={item.photo.blurhash}
              transparent={Boolean(item.photo.cutout)}
              fit={item.photo.cutout ? 'contain' : 'cover'}
              style={styles.fill}
            />
          ) : (
            <UtensilsCrossed size={20} color={theme.meta} />
          )}
        </View>
        <View style={styles.copy}>
          <Text
            variant="body-strong"
            numberOfLines={1}
            style={{ color: off ? theme.meta : theme.text }}
          >
            {item.name.en}
          </Text>
          {item.description?.en ? (
            <Text variant="caption" numberOfLines={2} style={{ color: theme.muted }}>
              {item.description.en}
            </Text>
          ) : null}
          {note ? (
            <Text
              variant="caption"
              numberOfLines={1}
              style={{
                color: note.off ? theme.error : theme.badgeInk,
                fontFamily: theme.fonts.strong,
              }}
            >
              {note.label}
            </Text>
          ) : null}
        </View>
        <View style={styles.priceCol}>
          <DishPrice
            item={item}
            currency={currency}
            from={priceFrom(item)}
            color={off ? theme.meta : theme.ink}
          />
        </View>
      </Pressable>
      {onAdd ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('menu.addA11y', { name: item.name.en })}
          hitSlop={tokens.space[2]}
          onPress={onAdd}
          style={({ pressed }) => [
            styles.add,
            {
              backgroundColor: pressed ? theme.wash : theme.surface,
              borderColor: theme.line,
            },
          ]}
        >
          <Plus size={15} color={theme.ink} strokeWidth={2.4} />
        </Pressable>
      ) : null}
    </View>
  );
}

const THUMB = 64;
const ADD = 28;

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    padding: tokens.space[2] + 2,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  dimCard: { opacity: 0.6 },
  open: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
  },
  pressed: { opacity: 0.85 },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { width: '100%', height: '100%' },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  priceCol: { alignItems: 'flex-end', flexShrink: 0, paddingStart: tokens.space[1] },
  add: {
    width: ADD,
    height: ADD,
    borderRadius: ADD / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
