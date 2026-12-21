import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react-native';
import type { MenuItem } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { useTheme } from '@/ui/theme';
import { DishPrice } from './DishPrice';
import { dishNote } from './dishNote';
import { priceFrom } from './guestMenu';

/**
 * Editorial menu design: one dish as words first, like a printed menu. Name and price on one
 * line, the description under it, a small photo on the right when there is one, and a hairline
 * between dishes.
 */
export function DishLine({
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
        <View style={styles.copy}>
          <View style={styles.top}>
            <Text
              variant="body-strong"
              numberOfLines={2}
              style={[styles.name, { color: off ? theme.meta : theme.text }]}
            >
              {item.name.en}
            </Text>
            <DishPrice item={item} currency={currency} from={priceFrom(item)} />
          </View>
          {item.description?.en ? (
            <Text variant="caption" numberOfLines={2} style={{ color: theme.muted }}>
              {item.description.en}
            </Text>
          ) : null}
          {note ? (
            <Text
              variant="caption"
              style={{
                color: note.off ? theme.error : theme.badgeInk,
                fontFamily: theme.fonts.strong,
              }}
            >
              {note.label}
            </Text>
          ) : null}
        </View>
        {item.photo ? (
          <VenueImage
            url={item.photo.url}
            alt={item.photo.alt ?? item.name.en}
            blurhash={item.photo.blurhash}
            transparent={Boolean(item.photo.cutout)}
            fit={item.photo.cutout ? 'contain' : 'cover'}
            style={[styles.thumb, off && styles.dim]}
          />
        ) : null}
      </Pressable>
      {onAdd ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('menu.addA11y', { name: item.name.en })}
          hitSlop={tokens.space[2]}
          onPress={onAdd}
          style={({ pressed }) => [
            styles.add,
            { borderColor: theme.line, backgroundColor: pressed ? theme.wash : theme.white },
          ]}
        >
          <Plus size={16} color={theme.text} strokeWidth={2.5} />
        </Pressable>
      ) : null}
    </View>
  );
}

const THUMB = 56;
const ADD = 28;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingVertical: tokens.space[4],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  pressed: { opacity: 0.85 },
  copy: { flex: 1, gap: 2, minWidth: 0 },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: tokens.space[3] },
  name: { flex: 1 },
  thumb: { width: THUMB, height: THUMB, borderRadius: tokens.radius.md },
  dim: { opacity: 0.45 },
  add: {
    width: ADD,
    height: ADD,
    borderRadius: ADD / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
