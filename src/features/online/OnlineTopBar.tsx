import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TextField } from '@/ui/TextField';
import { useFocusRing } from '@/ui/useFocusRing';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Menu, ReceiptText, Search, ShoppingCart, X } from 'lucide-react-native';
import type { VenuePublic } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { guestFont, useTheme } from '@/ui/theme';
import { cartCount, linesFor, useCart } from '@/features/cart';
import { PANEL_MAX, type MenuSearch } from '@/features/menu';
import { VenueLogo } from '@/features/venue';
import { OnlineMenuSheet } from './OnlineMenuSheet';

/**
 * The online page's top bar, fixed above the page (design canvas, 30 Nov 2026): ☰ menu, logo and
 * name, then on desktop a wide search field, the basket and Your orders. Phones keep ☰, name, a
 * search button (it opens the field in the bar) and the basket. Pickup or delivery is chosen
 * at checkout.
 */
export function OnlineTopBar({
  venue,
  topInset,
  wide,
  search,
  canOrder,
}: {
  venue: VenuePublic;
  topInset: number;
  wide: boolean;
  search: MenuSearch;
  canOrder: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const { ring, focusProps } = useFocusRing();
  const count = useCart((state) => cartCount(linesFor(state, venue.slug)));
  const round = [styles.round, { backgroundColor: theme.wash }];

  const field = (autoFocus: boolean) => (
    <View style={[styles.field, { backgroundColor: theme.wash }, ring]}>
      <Search size={18} color={theme.meta} strokeWidth={2} />
      <TextField
        inBox
        {...focusProps}
        value={search.query}
        onChangeText={search.onQuery}
        placeholder={t('online.searchVenue', { name: venue.name })}
        placeholderTextColor={theme.meta}
        accessibilityLabel={t('menu.search')}
        returnKeyType="search"
        autoFocus={autoFocus}
        style={[styles.input, { color: theme.text }]}
      />
      {search.query || !wide ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('menu.closeSearch')}
          hitSlop={8}
          onPress={() => {
            search.onQuery('');
            setSearching(false);
          }}
        >
          <X size={18} color={theme.muted} strokeWidth={2} />
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <View
      style={[
        styles.bar,
        { paddingTop: topInset, backgroundColor: theme.white, borderColor: theme.line },
      ]}
    >
      <View style={[styles.inner, wide && styles.innerWide]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('online.openMenu')}
          onPress={() => setMenuOpen(true)}
          style={styles.icon}
        >
          <Menu size={22} color={theme.text} strokeWidth={2} />
        </Pressable>
        {!wide && searching ? (
          field(true)
        ) : (
          <View style={[styles.identity, !wide && styles.grow]}>
            <VenueLogo venue={venue} size={wide ? 36 : 32} />
            <Text
              variant="title"
              numberOfLines={1}
              style={[styles.name, { fontSize: wide ? 20 : 17 }]}
            >
              {venue.name}
            </Text>
          </View>
        )}
        {wide ? field(false) : null}
        {!wide && !searching ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('menu.search')}
            onPress={() => setSearching(true)}
            style={round}
          >
            <Search size={18} color={theme.text} strokeWidth={2} />
          </Pressable>
        ) : null}
        {canOrder ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('online.basket', { count })}
            onPress={() => router.push(`/${venue.slug}/order`)}
            style={round}
          >
            <ShoppingCart size={wide ? 20 : 18} color={theme.text} strokeWidth={2} />
            {count > 0 ? (
              <View
                style={[styles.badge, { backgroundColor: theme.fill, borderColor: theme.white }]}
              >
                <Text variant="caption" style={[styles.badgeText, { color: theme.onFill }]}>
                  {count}
                </Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}
        {wide ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('myOrders.open')}
            onPress={() => router.push(`/${venue.slug}/orders`)}
            style={round}
          >
            <ReceiptText size={20} color={theme.text} strokeWidth={2} />
          </Pressable>
        ) : null}
      </View>
      <OnlineMenuSheet venue={venue} open={menuOpen} onClose={() => setMenuOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 10 },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[2] + 2,
  },
  innerWide: {
    gap: tokens.space[4],
    width: '100%',
    maxWidth: PANEL_MAX + tokens.space[6] * 2,
    alignSelf: 'center',
    paddingHorizontal: tokens.space[6],
    paddingVertical: tokens.space[3] + 2,
  },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] + 2, minWidth: 0 },
  grow: { flex: 1, minWidth: 0 },
  name: { flexShrink: 1, fontFamily: guestFont.strong },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2] + 2,
    height: 46,
    paddingHorizontal: tokens.space[4],
    borderRadius: tokens.radius.full,
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontFamily: guestFont.regular,
    fontSize: 15,
  },
  round: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 20,
    height: 20,
    paddingHorizontal: tokens.space[1],
    borderRadius: tokens.radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 11, lineHeight: 13, fontFamily: guestFont.strong },
});
