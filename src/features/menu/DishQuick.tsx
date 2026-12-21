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
 * Quick order menu design: a short row made for fast tapping. Small photo, one line of name, the
 * price, and a round + on the right. No description, so a long menu fits on few screens.
 */
export function DishQuick({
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
    <View style={[styles.row, { borderBottomColor: theme.line }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={note?.off ? `${item.name.en}, ${note.label}` : item.name.en}
        onPress={onOpen}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <View style={[styles.thumb, { backgroundColor: theme.wash }, off && styles.dim]}>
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
            <UtensilsCrossed size={18} color={theme.meta} />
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
          <View style={styles.meta}>
            <DishPrice item={item} currency={currency} from={priceFrom(item)} />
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
            { backgroundColor: pressed ? theme.pressed : theme.fill },
          ]}
        >
          <Plus size={18} color={theme.onFill} strokeWidth={2.5} />
        </Pressable>
      ) : null}
    </View>
  );
}

const THUMB = 44;
const ADD = 36;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingVertical: tokens.space[2] + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  pressed: { opacity: 0.85 },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: tokens.radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { width: '100%', height: '100%' },
  dim: { opacity: 0.45 },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  add: {
    width: ADD,
    height: ADD,
    borderRadius: ADD / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
