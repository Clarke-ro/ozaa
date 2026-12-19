import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { UtensilsCrossed } from 'lucide-react-native';
import type { components } from '@/lib/api/schema';
import { hapticSelection } from '@/lib/haptics';
import { tokens } from '@/theme/tokens';
import { VenueImage } from '@/ui/VenueImage';
import { useTheme } from '@/ui/theme';

type Photo = components['schemas']['Image'];

// Dish photos are mostly a plate shot from above. A slight zoom inside the circle trims the
// table edge so the dish reads as a round plate, as on the dish cards.
const ZOOM = 1.13;
const THUMB = 44;

/**
 * The dish photo as a big round plate (Clarke's design, 12 Dec 2026), to match the dish cards.
 * With more than one photo, small round photos under it switch the picture. `ring` draws a white
 * edge, for a plate that sits over the top of the phone sheet.
 */
export function DishPlate({
  photos,
  name,
  size,
  ring = false,
}: {
  photos: Photo[];
  name: string;
  size: number;
  ring?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [page, setPage] = useState(0);
  const photo = photos[page] ?? photos[0];
  const cutout = Boolean(photo?.cutout);

  return (
    <View style={styles.wrap}>
      <View
        style={[
          cutout ? styles.cutoutPlate : [styles.plate, { backgroundColor: theme.wash }],
          { width: size, height: size },
          !cutout && ring && [styles.ring, { borderColor: theme.white }],
        ]}
      >
        {photo ? (
          <VenueImage
            url={photo.url}
            alt={photo.alt ?? name}
            blurhash={photo.blurhash}
            transparent={cutout}
            fit={cutout ? 'contain' : 'cover'}
            style={cutout ? styles.cutoutPhoto : styles.photo}
          />
        ) : (
          <UtensilsCrossed size={Math.round(size / 5)} color={theme.meta} />
        )}
      </View>
      {photos.length > 1 ? (
        <View style={styles.thumbs}>
          {photos.map((p, index) => {
            const on = index === page;
            return (
              <Pressable
                key={p.url}
                accessibilityRole="button"
                accessibilityLabel={t('menu.photoOf', { index: index + 1, count: photos.length })}
                aria-selected={on}
                onPress={() => {
                  void hapticSelection();
                  setPage(index);
                }}
                style={[styles.thumb, { borderColor: on ? theme.fill : theme.white }]}
              >
                <VenueImage
                  url={p.url}
                  blurhash={p.blurhash}
                  alt=""
                  transparent={Boolean(p.cutout)}
                  fit={p.cutout ? 'contain' : 'cover'}
                  style={styles.thumbPhoto}
                />
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: tokens.space[5] },
  plate: {
    borderRadius: 999,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 22px 40px rgba(17, 17, 17, 0.22)',
  },
  cutoutPlate: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: { borderWidth: 5 },
  photo: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    transform: [{ scale: ZOOM }],
  },
  cutoutPhoto: {
    width: '100%',
    height: '100%',
    filter: 'drop-shadow(0 18px 28px rgba(17, 17, 17, 0.2))',
  },
  thumbs: { flexDirection: 'row', gap: tokens.space[2] },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: 2.5,
    overflow: 'hidden',
  },
  thumbPhoto: { width: '100%', height: '100%' },
});
