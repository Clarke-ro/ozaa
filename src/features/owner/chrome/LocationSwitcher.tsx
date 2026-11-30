import { splitLocationName } from './locationName';
import { useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type HostInstance,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Building2, Check, ChevronDown, ChevronRight, Plus } from 'lucide-react-native';
import { VenueImage } from '@/ui/VenueImage';
import type { Location } from '@/lib/api/types';
import { api } from '@/lib/api';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerSession } from '@/features/session';
import { hapticSelection } from '@/lib/haptics';
import { ownerKeys } from '../data/keys';

/** The location's own logo, or its first letter on a grey tile when it has none. Never the Cravins mark. */
function LocationLogo({
  location,
  size,
  round,
  fallbackName,
}: {
  location: Location | undefined;
  size: number;
  round?: boolean;
  /** For the first letter when the location itself isn't known. */
  fallbackName?: string;
}) {
  const theme = useTheme();
  const box = { width: size, height: size, borderRadius: round ? size / 2 : tokens.radius.sm };
  if (location?.logo?.url) return <VenueImage url={location.logo.url} alt="" style={box} />;
  const letterOf = location?.name || fallbackName;
  return (
    <View style={[box, styles.initial, { backgroundColor: theme.wash }]}>
      {letterOf ? (
        <Text variant="body-strong" style={{ color: theme.text }}>
          {letterOf.charAt(0).toUpperCase()}
        </Text>
      ) : (
        <Building2 size={16} color={theme.meta} />
      )}
    </View>
  );
}

/**
 * Shows the active location. Tapping it drops one card over the page (nothing below moves) with a
 * pill per location, the current one ticked, then Add location and Manage locations.
 * `chip` sits in the phone bar on Today; `pill` sits at the right of a page title on wide screens
 * (name and area, then the logo, as in Clarke's Chowdeck screens).
 */
export function LocationSwitcher({ variant }: { variant: 'chip' | 'pill' }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const venueId = useOwnerSession((state) => state.venueId);
  const switchVenue = useOwnerSession((state) => state.switchVenue);
  const [open, setOpen] = useState(false);
  const anchor = useRef<HostInstance>(null);
  const [at, setAt] = useState({ x: 0, y: 0 });
  const { width: screenWidth } = useWindowDimensions();
  const openMenu = () => {
    // Measure the button so the menu hangs from it, wherever the button sits on screen.
    anchor.current?.measureInWindow((x, y, _width, height) => {
      setAt({ x, y: y + height + tokens.space[1] });
      setOpen(true);
    });
  };
  const menuWidth = Math.min(screenWidth - tokens.space[4] * 2, MENU_WIDTH);
  const go = (href: '/owner/business' | '/owner/business?add=1') => {
    setOpen(false);
    router.push(href);
  };

  const business = useQuery({
    queryKey: ownerKeys.business(),
    queryFn: () => api.ownerGetBusiness(),
  });
  // The open venue itself, for when the business list doesn't hold it yet.
  const venue = useQuery({
    queryKey: ownerKeys.venue(venueId ?? ''),
    queryFn: () => api.ownerGetVenue(venueId ?? ''),
    enabled: Boolean(venueId),
  });
  const locations = business.data?.locations ?? [];
  const active = locations.find((location) => location.id === venueId);
  // Never show a made-up venue name while loading.
  const name =
    active?.name ??
    venue.data?.name ??
    (business.isPending || venue.isPending ? '' : t('ownerKit.chooseLocation'));
  const pill = variant === 'pill';
  const parts = splitLocationName(name);
  // Canvas: the venue on the first line, the area (from the name, else the city) under it.
  const area =
    parts.area ?? active?.city ?? active?.address1 ?? (venue.data?.location.label || null);
  const count = t('ownerChrome.locationCount', { count: locations.length });

  return (
    <>
      <Pressable
        ref={anchor}
        accessibilityRole="button"
        accessibilityLabel={t('ownerKit.locationA11y', { name })}
        accessibilityHint={t('ownerKit.switchLocation')}
        aria-expanded={open}
        onPress={openMenu}
        style={({ pressed }) => [
          pill ? styles.pill : styles.chip,
          {
            borderColor: open ? theme.text : theme.line,
            backgroundColor: pressed ? theme.wash : theme.surface,
          },
        ]}
      >
        {pill ? null : <Building2 size={16} color={theme.text} />}
        <View style={pill ? styles.pillCopy : styles.chipCopy}>
          <Text variant="body-strong" numberOfLines={1} style={styles.name}>
            {pill ? parts.title : name}
          </Text>
          {pill && locations.length > 0 ? (
            <Text variant="caption" numberOfLines={1} style={{ color: theme.meta }}>
              {area ? `${area} · ${count}` : count}
            </Text>
          ) : null}
        </View>
        {pill ? (
          <LocationLogo location={active} size={tokens.space[8]} round fallbackName={name} />
        ) : (
          <ChevronDown size={16} color={theme.meta} />
        )}
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        {/* Tapping anywhere outside the menu closes it. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ownerKit.closeMenu')}
          style={StyleSheet.absoluteFill}
          onPress={() => setOpen(false)}
        />
        <View
          accessibilityRole="menu"
          style={[
            styles.menu,
            {
              top: at.y,
              left: Math.max(
                tokens.space[4],
                Math.min(at.x, screenWidth - menuWidth - tokens.space[4]),
              ),
              width: menuWidth,
              backgroundColor: theme.surface,
            },
          ]}
        >
          {locations.map((location) => {
            const selected = location.id === venueId;
            return (
              <Pressable
                key={location.id}
                accessibilityRole="radio"
                aria-checked={selected}
                onPress={() => {
                  void hapticSelection();
                  switchVenue(location.id);
                  setOpen(false);
                }}
                style={({ pressed }) => [
                  styles.option,
                  {
                    backgroundColor: selected ? theme.tint : pressed ? theme.wash : theme.surface,
                    borderColor: selected ? theme.ink : theme.line,
                  },
                ]}
              >
                <LocationLogo location={location} size={tokens.space[6]} />
                <Text variant="body-strong" numberOfLines={1} style={styles.optionCopy}>
                  {location.name}
                  {location.city ? (
                    <Text variant="caption" style={{ color: theme.muted }}>
                      {`  ${location.city}`}
                    </Text>
                  ) : null}
                </Text>
                {selected ? <Check size={18} color={theme.ink} strokeWidth={2.5} /> : null}
              </Pressable>
            );
          })}
          <Pressable
            accessibilityRole="button"
            onPress={() => go('/owner/business?add=1')}
            style={({ pressed }) => [
              styles.option,
              {
                backgroundColor: pressed ? theme.wash : theme.surface,
                borderColor: theme.line,
              },
            ]}
          >
            <Plus size={16} color={theme.ink} />
            <Text variant="body-strong" style={[styles.optionCopy, { color: theme.ink }]}>
              {t('ownerBusiness.addLocation')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="link"
            onPress={() => go('/owner/business')}
            style={({ pressed }) => [
              styles.option,
              {
                backgroundColor: pressed ? theme.wash : theme.surface,
                borderColor: theme.line,
              },
            ]}
          >
            <Text variant="body" style={[styles.optionCopy, { color: theme.muted }]}>
              {t('ownerKit.manageLocations')}
            </Text>
            <ChevronRight size={18} color={theme.meta} />
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

// Wide enough for a long venue name and city; narrower screens use their width less the gutters.
const MENU_WIDTH = 300;

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    minHeight: tokens.touchTarget,
    maxWidth: 220,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipCopy: { flexShrink: 1 },
  // The header pill: 6 px round the logo, 16 px before the words.
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    maxWidth: 280,
    minHeight: tokens.touchTarget,
    paddingVertical: 6,
    paddingLeft: tokens.space[4],
    paddingRight: tokens.space[2],
    borderRadius: tokens.radius.full,
    borderWidth: 1,
  },
  pillCopy: { flexShrink: 1, minWidth: 0 },
  initial: { alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: tokens.type.caption.size + 1 },
  // One card holds the menu; inside it each location is a pill the size of the location button.
  menu: {
    position: 'absolute',
    gap: tokens.space[2],
    padding: tokens.space[2],
    borderRadius: tokens.radius.lg,
    borderCurve: 'continuous',
    boxShadow: tokens.shadow.card,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    minHeight: tokens.touchTarget,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  optionCopy: { flex: 1, gap: 2 },
});
