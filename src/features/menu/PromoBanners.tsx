import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, Tag } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { guestFont, useTheme } from '@/ui/theme';
import type { PromoBanner } from './promoBanners';
import { useStoreLayout } from './storeLayout';

/**
 * Sliding banners at the top of the online page (design canvas, Clarke 30 Nov 2026), to advertise
 * an offer or announce something: black on the left with the headline, the dish's photo on the
 * right. One slide at a time, dots under it, arrows on desktop. Hidden when nothing is on.
 */
export function PromoBanners({
  banners,
  onOpen,
}: {
  banners: PromoBanner[];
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
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(banners.length - 1, next));
    setIndex(clamped);
    pager.current?.scrollTo({ x: clamped * width, animated: true });
  };
  const height = wide ? 320 : 184;
  const ends = (iso: string) =>
    t('online.until', {
      date: new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
    });

  return (
    <View style={styles.wrap}>
      <View
        style={[styles.frame, { height, backgroundColor: theme.black }]}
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
          {banners.map((banner) => (
            <View key={banner.id} style={[styles.slide, { width, height }]}>
              <View
                style={[
                  styles.words,
                  wide ? styles.wordsWide : null,
                  { flexBasis: banner.item ? (wide ? '46%' : '56%') : '100%' },
                ]}
              >
                <View style={[styles.tag, { backgroundColor: theme.fill }]}>
                  {banner.item ? null : <Tag size={12} color={theme.onFill} strokeWidth={2.5} />}
                  <Text variant="caption" style={[styles.tagText, { color: theme.onFill }]}>
                    {banner.endsAt ? ends(banner.endsAt) : t('online.offer')}
                  </Text>
                </View>
                <Text
                  variant="display-l"
                  numberOfLines={2}
                  style={[wide ? styles.titleWide : styles.title, { color: theme.white }]}
                >
                  {banner.title}
                </Text>
                {banner.detail ? (
                  <Text
                    variant="body"
                    numberOfLines={2}
                    style={[wide ? styles.detailWide : styles.detail, { color: theme.line }]}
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
                    {wide ? <ArrowRight size={16} color={theme.black} strokeWidth={2.5} /> : null}
                  </Pressable>
                ) : null}
              </View>
              {banner.item?.photo ? (
                <VenueImage
                  url={banner.item.photo.url}
                  alt={banner.item.photo.alt ?? banner.item.name.en}
                  blurhash={banner.item.photo.blurhash}
                  style={styles.photo}
                />
              ) : null}
            </View>
          ))}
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
                { backgroundColor: i === index ? theme.black : theme.line },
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
  wrap: {
    gap: tokens.space[3],
    paddingHorizontal: tokens.grid.mobile.margin,
    paddingTop: tokens.space[2],
  },
  frame: { borderRadius: tokens.radius.lg, borderCurve: 'continuous', overflow: 'hidden' },
  slide: { flexDirection: 'row' },
  words: {
    flexGrow: 0,
    flexShrink: 0,
    justifyContent: 'center',
    gap: tokens.space[2],
    padding: tokens.space[4] + 2,
  },
  wordsWide: { gap: tokens.space[3] + 2, paddingHorizontal: 72, paddingVertical: tokens.space[8] },
  tag: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: tokens.space[2],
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
  title: { fontSize: 24, lineHeight: 28 },
  titleWide: { fontSize: 44, lineHeight: 50 },
  detail: { fontSize: 13, lineHeight: 18 },
  detailWide: { fontSize: 17, lineHeight: 25 },
  cta: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    height: 34,
    marginTop: 2,
    paddingHorizontal: tokens.space[3] + 2,
    borderRadius: tokens.radius.full,
  },
  ctaWide: { height: 44, paddingHorizontal: tokens.space[5], marginTop: tokens.space[1] + 2 },
  ctaText: { fontFamily: guestFont.strong, fontSize: 14 },
  photo: { flex: 1, height: '100%' },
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
