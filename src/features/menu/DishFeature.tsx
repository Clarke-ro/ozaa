import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { UtensilsCrossed } from 'lucide-react-native';
import type { MenuItem } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { AddPill } from '@/ui/AddPill';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { useTheme } from '@/ui/theme';
import { DishPrice } from './DishPrice';
import { dishNote } from './dishNote';
import { priceFrom } from './guestMenu';

/**
 * Showcase menu design: one dish as a big card. The photo fills the top, then the name, two
 * lines of description, the price and "+ Add". A cutout photo floats on the soft grey wash
 * instead of being cropped.
 */
export function DishFeature({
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
  const cutout = Boolean(item.photo?.cutout);
  const name = item.name.en;
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={note?.off ? `${name}, ${note.label}` : name}
        onPress={onOpen}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <View style={[styles.photo, { backgroundColor: theme.wash }, off && styles.dim]}>
          {item.photo ? (
            <VenueImage
              url={item.photo.url}
              alt={item.photo.alt ?? name}
              blurhash={item.photo.blurhash}
              transparent={cutout}
              fit={cutout ? 'contain' : 'cover'}
              style={cutout ? styles.cutout : styles.fill}
            />
          ) : (
            <UtensilsCrossed size={32} color={theme.meta} />
          )}
        </View>
        <View style={styles.copy}>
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
          <Text variant="title" numberOfLines={1} style={{ color: off ? theme.meta : theme.text }}>
            {name}
          </Text>
          {item.description?.en ? (
            <Text variant="body" numberOfLines={2} style={{ color: theme.muted }}>
              {item.description.en}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <View style={styles.foot}>
        <DishPrice item={item} currency={currency} from={priceFrom(item)} />
        {off ? null : (
          <AddPill
            label={t('menu.addShort')}
            accessibilityLabel={
              onAdd ? t('menu.addA11y', { name }) : t('menu.chooseA11y', { name })
            }
            onPress={onAdd ?? onOpen}
            color={{ fill: theme.fill, ink: theme.onFill }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    boxShadow: '0 4px 14px rgba(17, 17, 17, 0.06)',
  },
  open: { gap: tokens.space[3] },
  pressed: { opacity: 0.85 },
  photo: {
    width: '100%',
    aspectRatio: 4 / 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fill: { width: '100%', height: '100%' },
  // Room around a cutout so the dish floats instead of touching the card's edges.
  cutout: {
    width: '80%',
    height: '80%',
    filter: 'drop-shadow(0 10px 16px rgba(17, 17, 17, 0.16))',
  },
  dim: { opacity: 0.45 },
  copy: { gap: 2, paddingHorizontal: tokens.space[4] },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
    padding: tokens.space[4],
    paddingTop: tokens.space[3],
    marginTop: 'auto',
  },
});
