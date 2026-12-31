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
import { OnlineMenuSheet } from './OnlineMenuSheet';

/**
 * Slim mobile-first utility bar above the online menu: ☰ venue menu, search input, basket, and
 * Your orders on wide screens. Venue logo & name live once in the chosen MenuTemplateHeader below.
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
  const { ring, focusProps } = useFocusRing();
  const count = useCart((state) => cartCount(linesFor(state, venue.slug)));
  const round = [styles.round, { backgroundColor: theme.wash }];

  return (
    <View
      style={[
        styles.bar,
        { paddingTop: topInset, backgroundColor: theme.surface, borderColor: theme.line },
      ]}
    >
      <View style={styles.inner}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('online.openMenu')}
          onPress={() => setMenuOpen(true)}
          style={styles.icon}
        >
          <Menu size={20} color={theme.text} strokeWidth={2} />
        </Pressable>

        <View style={[styles.field, { backgroundColor: theme.wash }, ring]}>
          <Search size={16} color={theme.meta} strokeWidth={2} />
          <TextField
            inBox
            {...focusProps}
            value={search.query}
            onChangeText={search.onQuery}
            placeholder={t('online.searchVenue', { name: venue.name })}
            placeholderTextColor={theme.meta}
            accessibilityLabel={t('menu.search')}
            returnKeyType="search"
            style={[styles.input, { color: theme.text }]}
          />
          {search.query ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('menu.closeSearch')}
              hitSlop={8}
              onPress={() => search.onQuery('')}
            >
              <X size={16} color={theme.muted} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>

        {canOrder ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('online.basket', { count })}
            onPress={() => router.push(`/${venue.slug}/order`)}
            style={round}
          >
            <ShoppingCart size={18} color={theme.text} strokeWidth={2} />
            {count > 0 ? (
              <View
                style={[styles.badge, { backgroundColor: theme.fill, borderColor: theme.surface }]}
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
            <ReceiptText size={18} color={theme.text} strokeWidth={2} />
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
    width: '100%',
    maxWidth: PANEL_MAX,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[2],
  },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    height: 44,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.full,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: 44,
    fontFamily: guestFont.regular,
    fontSize: 14,
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 19,
    height: 19,
    paddingHorizontal: tokens.space[1],
    borderRadius: tokens.radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 10.5, lineHeight: 12.5, fontFamily: guestFont.strong },
});
