import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import type { Image } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { guestFont, useTheme } from '@/ui/theme';
import type { PromoBanner } from './promoBanners';
import { PANEL_MAX, useStoreLayout } from './storeLayout';

// Deep grounds for the slides, one after another, so white words on them read at 10:1 or more.
// Food on a solid colour, as Clarke's banner examples (30 Nov 2026).
const GROUNDS = ['#12304A', '#111111', '#7A1F12', '#7C2D12'];
// Plato's banner proportions (orderplato.com, 30 Nov 2026): 1240 × 540 on desktop, 358 × 295 on
// a phone.
const WIDE_RATIO = 540 / 1240;
const PHONE_RATIO = 295 / 358;

/**
 * Where a plate sits: its size as a share of the banner's height, and how far in from a side as
 * shares of the width (x) and height (y). Negative numbers let a plate run off the edge, as food
 * photographed from above does. The words stay in the open middle.
 */
type Spot = {
  size: number;
  side: 'left' | 'right';
  x: number;
  edge: 'top' | 'bottom';
  y: number;
};
const WIDE_SPOTS: Spot[] = [
  { size: 0.6, side: 'left', x: -0.03, edge: 'top', y: -0.12 },
  { size: 0.56, side: 'right', x: -0.04, edge: 'top', y: -0.1 },
  { size: 0.42, side: 'left', x: 0.1, edge: 'bottom', y: -0.1 },
  { size: 0.46, side: 'right', x: 0.08, edge: 'bottom', y: -0.14 },
  // The small ones sit clear of the arrows at the middle of each side.
  { size: 0.26, side: 'left', x: 0.075, edge: 'bottom', y: 0.3 },
  { size: 0.24, side: 'right', x: 0.075, edge: 'bottom', y: 0.34 },
];
const PHONE_SPOTS: Spot[] = [
  { size: 0.46, side: 'left', x: -0.08, edge: 'top', y: -0.12 },
  { size: 0.44, side: 'right', x: -0.08, edge: 'top', y: -0.1 },
  { size: 0.38, side: 'left', x: -0.05, edge: 'bottom', y: -0.12 },
  { size: 0.4, side: 'right', x: 0.04, edge: 'bottom', y: -0.16 },
];
const placeOf = (spot: Spot, width: number, height: number) => ({
  [spot.side]: Math.round(width * spot.x),
  [spot.edge]: Math.round(height * spot.y),
});

/**
 * Sliding banners at the top of a guest menu, to advertise an offer or announce something. Each is
 * made from the venue's own dish photos: plates seen from above around the edges of a solid
 * colour, with soft shadows, and the headline and Order now in the open middle (Clarke's banner
 * examples, 30 Nov 2026). One slide at a time, dots under it, arrows on desktop.
 */
export function PromoBanners({
  banners,
  photos,
  onOpen,
}: {
  banners: PromoBanner[];
  /** The menu's dish photos, for the edges of a banner whose offer has no dish of its own. */
  photos: Image[];
  onOpen: (menuItemId: string) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { wide } = useStoreLayout();
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const pager = useRef<{ scrollTo: (options: { x: number; animated?: boolean }) => void } | null>(
    null,
  );
  if (banners.length === 0) return null;
  const height = Math.round(width * (wide ? WIDE_RATIO : PHONE_RATIO)) || (wide ? 540 : 295);
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(banners.length - 1, next));
    setIndex(clamped);
    pager.current?.scrollTo({ x: clamped * width, animated: true });
  };
  const ends = (iso: string) =>
    t('online.until', {
      date: new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
    });
  const spots = wide ? WIDE_SPOTS : PHONE_SPOTS;
  // Plates around the edges: the offer's dish first and biggest, then others from the menu, each
  // photo once. With fewer photos than spots, the smallest spots stay empty.
  const platesFor = (banner: PromoBanner, n: number): Image[] => {
    const own = banner.item?.photo ? [banner.item.photo] : [];
    const rest = photos.filter((p) => p.url !== own[0]?.url);
    const start = n % Math.max(rest.length, 1);
    const unique = [
      ...new Map([...own, ...rest.slice(start), ...rest].map((p) => [p.url, p])).values(),
    ];
    return unique.slice(0, spots.length);
  };

  return (
    <View style={[styles.wrap, !wide && styles.wrapPhone]}>
      <View
        style={[styles.frame, { height }]}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        <ScrollView
          ref={(node) => {
            pager.current = node ? { scrollTo: (options) => node.scrollTo(options) } : null;
          }}
          horizontal
          pagingEnabled
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={(event) => {
            if (width > 0) setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
          }}
        >
          {banners.map((banner, n) => {
            const plates = platesFor(banner, n);
            return (
              <View
                key={banner.id}
                style={[
                  styles.slide,
                  { width, height, backgroundColor: GROUNDS[n % GROUNDS.length] },
                ]}
              >
                {plates.map((photo, i) => {
                  const spot = spots[i] as Spot;
                  const size = Math.round(height * spot.size);
                  return (
                    <View
                      key={`${photo.url}-${i}`}
                      style={[
                        styles.plate,
                        placeOf(spot, width, height),
                        { width: size, height: size, borderRadius: size / 2 },
                      ]}
                    >
                      <View style={[styles.round, { borderRadius: size / 2 }]}>
                        <VenueImage
                          url={photo.url}
                          alt=""
                          blurhash={photo.blurhash}
                          style={[StyleSheet.absoluteFill, styles.zoom]}
                        />
                      </View>
                    </View>
                  );
                })}
                <View style={[styles.words, wide && styles.wordsWide]}>
                  <View style={[styles.tag, { backgroundColor: theme.fill }]}>
                    <Text variant="caption" style={[styles.tagText, { color: theme.onFill }]}>
                      {banner.endsAt ? ends(banner.endsAt) : t('online.offer')}
                    </Text>
                  </View>
                  <Text
                    variant="display-l"
                    numberOfLines={2}
                    style={[
                      wide ? styles.titleWide : styles.title,
                      styles.center,
                      { color: theme.white },
                    ]}
                  >
                    {banner.title}
                  </Text>
                  {banner.detail ? (
                    <Text
                      variant="body"
                      numberOfLines={2}
                      style={[
                        wide ? styles.detailWide : styles.detail,
                        styles.center,
                        { color: theme.line },
                      ]}
                    >
                      {banner.detail}
                    </Text>
                  ) : null}
                  {banner.item ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('online.orderNowA11y', { name: banner.item.name.en })}
                      onPress={() => banner.item && onOpen(banner.item.id)}
                      style={({ pressed }) => [
                        styles.cta,
                        wide && styles.ctaWide,
                        { backgroundColor: pressed ? theme.line : theme.white },
                      ]}
                    >
                      <Text variant="caption" style={[styles.ctaText, { color: theme.black }]}>
                        {t('online.orderNow')}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}
        </ScrollView>
        {wide && banners.length > 1 ? (
          <>
            <Arrow side="left" disabled={index === 0} onPress={() => go(index - 1)} />
            <Arrow
              side="right"
              disabled={index === banners.length - 1}
              onPress={() => go(index + 1)}
            />
          </>
        ) : null}
      </View>
      {banners.length > 1 ? (
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no">
          {banners.map((banner, i) => (
            <View
              key={banner.id}
              style={[
                styles.dot,
                i === index && styles.dotOn,
                { backgroundColor: i === index ? theme.text : theme.line },
              ]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Arrow({
  side,
  disabled,
  onPress,
}: {
  side: 'left' | 'right';
  disabled: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const Icon = side === 'left' ? ArrowLeft : ArrowRight;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={side === 'left' ? t('menu.rowBack') : t('menu.rowMore')}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.arrow,
        side === 'left' ? styles.arrowLeft : styles.arrowRight,
        { backgroundColor: theme.white, opacity: disabled ? 0.5 : 1 },
      ]}
    >
      <Icon size={18} color={theme.black} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // As wide as the panels under it, centred.
  wrap: { gap: tokens.space[3], width: '100%', maxWidth: PANEL_MAX, alignSelf: 'center' },
  // Phones: 16 px either side of the banner, as Plato.
  wrapPhone: { paddingHorizontal: tokens.space[4] },
  frame: { borderRadius: tokens.radius.lg, borderCurve: 'continuous', overflow: 'hidden' },
  slide: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  // A soft shadow under each plate, as if it sits on the coloured table.
  plate: { position: 'absolute', boxShadow: '0 14px 28px rgba(0, 0, 0, 0.35)' },
  round: { flex: 1, overflow: 'hidden' },
  // Zoomed in a little, so the plate fills the circle and the table around it is cut away.
  zoom: { transform: [{ scale: 1.16 }] },
  words: {
    alignItems: 'center',
    gap: tokens.space[2],
    paddingHorizontal: tokens.space[8],
    maxWidth: '78%',
  },
  wordsWide: { gap: tokens.space[3] + 2, maxWidth: '56%' },
  center: { textAlign: 'center' },
  tag: {
    paddingHorizontal: tokens.space[2] + 2,
    paddingVertical: 3,
    borderRadius: tokens.radius.full,
  },
  tagText: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: guestFont.strong,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: { fontSize: 28, lineHeight: 32 },
  titleWide: { fontSize: 56, lineHeight: 62 },
  detail: { fontSize: 14, lineHeight: 20 },
  detailWide: { fontSize: 19, lineHeight: 27 },
  cta: {
    height: 38,
    marginTop: tokens.space[1],
    paddingHorizontal: tokens.space[5],
    borderRadius: tokens.radius.full,
    justifyContent: 'center',
  },
  ctaWide: { height: 48, paddingHorizontal: tokens.space[6] },
  ctaText: { fontFamily: guestFont.strong, fontSize: 15 },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLeft: { left: tokens.space[4] },
  arrowRight: { right: tokens.space[4] },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: tokens.space[2] },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotOn: { width: 24 },
});
