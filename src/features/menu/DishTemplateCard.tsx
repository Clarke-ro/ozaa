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
 * Elevated horizontal dish card shared by Classic Sheet and Signature Card templates:
 * rounded left food photo, bold name + two-line description, and bottom bar with accent price
 * on the left and a circular bordered + button on the right.
 */
export function DishTemplateCard({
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
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        <View style={[styles.photo, { backgroundColor: theme.wash }]}>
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
            <UtensilsCrossed size={22} color={theme.meta} />
          )}
        </View>
        <View style={styles.copy}>
          <View style={styles.topText}>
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
          <View style={styles.foot}>
            <DishPrice
              item={item}
              currency={currency}
              from={priceFrom(item)}
              color={off ? theme.meta : theme.ink}
            />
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
            {
              backgroundColor: pressed ? theme.wash : theme.surface,
              borderColor: theme.line,
            },
          ]}
        >
          <Plus size={16} color={theme.text} strokeWidth={2.2} />
        </Pressable>
      ) : null}
    </View>
  );
}

const PHOTO = 82;
const ADD = 30;

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: tokens.space[2] + 2,
    boxShadow: '0 2px 10px rgba(17, 17, 17, 0.05)',
  },
  dimCard: { opacity: 0.6 },
  body: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: tokens.space[3],
  },
  pressed: { opacity: 0.85 },
  photo: {
    width: PHOTO,
    height: PHOTO,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  fill: { width: '100%', height: '100%' },
  copy: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'space-between',
    paddingVertical: 1,
    gap: tokens.space[1],
  },
  topText: { gap: 2 },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingEnd: ADD + tokens.space[2],
  },
  add: {
    position: 'absolute',
    end: tokens.space[3],
    bottom: tokens.space[2] + 2,
    width: ADD,
    height: ADD,
    borderRadius: ADD / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
