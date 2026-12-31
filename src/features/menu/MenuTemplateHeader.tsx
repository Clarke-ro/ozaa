import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import Info from 'lucide-react-native/icons/info';
import Moon from 'lucide-react-native/icons/moon';
import Search from 'lucide-react-native/icons/search';
import Share2 from 'lucide-react-native/icons/share-2';
import Sun from 'lucide-react-native/icons/sun';
import type { MenuDesignPreset, VenuePublic } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { useTheme } from '@/ui/theme';
import { VenueLogo } from '@/features/venue';
import { MenuMetaStrip } from './MenuMetaStrip';
import { presetSpec } from './menuPreset';

/**
 * Mobile-first menu template header shared by Website Menu, Table Menu, and Owner Previews:
 * - Photo Grid (`studio_plate`): full-bleed cover banner, overlapping bottom-left logo, inline meta.
 * - Clean List (`quick_order`): top logo bar above full-bleed cover photo, inline meta.
 * - Classic Sheet (`editorial`): tall centered hero with logo & name on banner, curved sheet, inline meta.
 * - Signature Card (`showcase`): full-bleed cover photo, centered logo overlapping the seam, 3 boxed info cells.
 */
export function MenuTemplateHeader({
  venue,
  preset,
  tableCode = null,
  wide = false,
  compact = false,
  inPhone = false,
  pageBg,
  onBack,
  onInfo,
  onSearch,
  onShare,
  onToggleTheme,
}: {
  venue: VenuePublic;
  preset: MenuDesignPreset;
  /** Present on the Table Menu channel so the 3rd meta slot shows Table <code>. */
  tableCode?: string | null;
  wide?: boolean;
  /** Scaled down inside the owner template picker. */
  compact?: boolean;
  /** Adds top safe-area clearance inside the iPhone preview frame while keeping full-bleed art. */
  inPhone?: boolean;
  /** Background colour used for the header surface and Classic Sheet curved overlap. */
  pageBg?: string;
  onBack?: () => void;
  onInfo?: () => void;
  onSearch?: () => void;
  onShare?: () => void;
  onToggleTheme?: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const spec = presetSpec(preset);
  const dark = theme.scheme === 'dark';
  const sheetBg = pageBg ?? (spec.tintPage && !dark ? theme.tint : theme.bg);
  const iconSize = compact ? 13 : 16;
  const btnSize = compact ? 26 : 34;

  const circleBtn = (
    key: string,
    label: string,
    icon: ReactNode,
    onPress?: () => void,
    solid = true,
  ) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.circle,
        {
          width: btnSize,
          height: btnSize,
          borderRadius: btnSize / 2,
          backgroundColor: solid ? 'rgba(255, 255, 255, 0.92)' : pressed ? theme.line : theme.wash,
        },
        pressed && styles.pressed,
      ]}
    >
      {icon}
    </Pressable>
  );

  const actionInk = (solid: boolean) => (solid ? '#111111' : theme.text);

  const renderActions = (solid: boolean) => {
    const ink = actionInk(solid);
    const items: ReactNode[] = [];
    if (onInfo && spec.headerStyle === 'top_bar') {
      items.push(
        circleBtn('info', t('menu.venueInfo'), <Info size={iconSize} color={ink} />, onInfo, solid),
      );
    }
    if (onSearch) {
      items.push(
        circleBtn(
          'search',
          t('menu.search'),
          <Search size={iconSize} color={ink} />,
          onSearch,
          solid,
        ),
      );
    }
    if (onShare) {
      items.push(
        circleBtn('share', t('home.share'), <Share2 size={iconSize} color={ink} />, onShare, solid),
      );
    }
    if (onToggleTheme) {
      items.push(
        circleBtn(
          'theme',
          t('menu.toggleTheme'),
          dark ? <Sun size={iconSize} color={ink} /> : <Moon size={iconSize} color={ink} />,
          onToggleTheme,
          solid,
        ),
      );
    }
    return <View style={styles.actionRow}>{items}</View>;
  };

  const floatingBar = (
    <View
      style={[
        styles.floatingBar,
        inPhone && styles.floatingBarPhone,
        compact && styles.floatingBarCompact,
      ]}
    >
      {onBack ? (
        circleBtn(
          'back',
          t('common.back'),
          <ArrowLeft size={iconSize} color="#111111" strokeWidth={2.2} />,
          onBack,
          true,
        )
      ) : onInfo ? (
        circleBtn(
          'info',
          t('menu.venueInfo'),
          <Info size={iconSize} color="#111111" />,
          onInfo,
          true,
        )
      ) : (
        <View />
      )}
      {renderActions(true)}
    </View>
  );

  const padH = compact ? 10 : wide ? tokens.space[6] : tokens.grid.mobile.margin;
  const bannerHeight = compact ? 76 : wide ? 204 : inPhone ? 156 : 144;

  if (spec.headerStyle === 'top_bar') {
    return (
      <View style={{ backgroundColor: theme.surface }}>
        <View
          style={[
            styles.topBar,
            inPhone && styles.topBarPhone,
            { paddingHorizontal: padH, borderBottomColor: theme.line },
            compact && styles.topBarCompact,
          ]}
        >
          <View style={styles.topBarLeft}>
            {onBack
              ? circleBtn(
                  'back',
                  t('common.back'),
                  <ArrowLeft size={iconSize} color={theme.text} strokeWidth={2.2} />,
                  onBack,
                  false,
                )
              : null}
            <VenueLogo venue={venue} size={compact ? 24 : 34} />
            <Text
              variant={compact ? 'caption' : 'title'}
              accessibilityRole="header"
              numberOfLines={1}
              style={[styles.venueTitle, { fontFamily: theme.fonts.strong }]}
            >
              {venue.name}
            </Text>
          </View>
          {renderActions(false)}
        </View>
        <View style={[{ height: inPhone ? 128 : bannerHeight, backgroundColor: theme.wash }]}>
          <VenueImage
            url={venue.banner.url}
            alt={venue.banner.alt ?? venue.name}
            style={StyleSheet.absoluteFill}
          />
        </View>
        <View style={{ paddingHorizontal: padH, paddingTop: compact ? 6 : tokens.space[2] }}>
          <MenuMetaStrip venue={venue} variant="inline" tableCode={tableCode} compact={compact} />
        </View>
      </View>
    );
  }

  if (spec.headerStyle === 'centered_hero') {
    const heroHeight = compact ? 112 : wide ? 236 : inPhone ? 204 : 186;
    const logoSize = compact ? 38 : 54;
    return (
      <View style={{ backgroundColor: sheetBg }}>
        <View style={[styles.hero, { height: heroHeight, backgroundColor: theme.wash }]}>
          <VenueImage
            url={venue.banner.url}
            alt={venue.banner.alt ?? venue.name}
            style={StyleSheet.absoluteFill}
          />
          <View style={[StyleSheet.absoluteFill, styles.scrim]} />
          {floatingBar}
          <View style={[styles.heroCenter, compact && styles.heroCenterCompact]}>
            <View
              style={[
                styles.logoRing,
                { borderColor: '#FFFFFF', borderRadius: (logoSize + 4) / 2 },
              ]}
            >
              <VenueLogo venue={venue} size={logoSize} />
            </View>
            <Text
              variant={compact ? 'caption' : 'title'}
              accessibilityRole="header"
              numberOfLines={1}
              style={[styles.heroName, { fontFamily: theme.fonts.strong }]}
            >
              {venue.name}
            </Text>
          </View>
        </View>
        <View
          style={[
            styles.risingSheet,
            compact && styles.risingSheetCompact,
            { backgroundColor: sheetBg, paddingHorizontal: padH },
          ]}
        >
          <MenuMetaStrip venue={venue} variant="inline" tableCode={tableCode} compact={compact} />
        </View>
      </View>
    );
  }

  if (spec.headerStyle === 'seam_logo') {
    const logoSize = compact ? 40 : 60;
    return (
      <View style={{ backgroundColor: theme.surface }}>
        <View style={[styles.hero, { height: bannerHeight, backgroundColor: theme.wash }]}>
          <VenueImage
            url={venue.banner.url}
            alt={venue.banner.alt ?? venue.name}
            style={StyleSheet.absoluteFill}
          />
          {floatingBar}
        </View>
        <View
          style={[
            styles.seamBody,
            { paddingHorizontal: padH, paddingBottom: compact ? 8 : tokens.space[3] },
          ]}
        >
          <View
            style={[
              styles.logoRing,
              styles.seamLogo,
              {
                marginTop: -(logoSize / 2 + 2),
                borderColor: theme.surface,
                backgroundColor: theme.surface,
                borderRadius: (logoSize + 6) / 2,
              },
            ]}
          >
            <VenueLogo venue={venue} size={logoSize} />
          </View>
          <Text
            variant={compact ? 'caption' : 'title'}
            accessibilityRole="header"
            numberOfLines={1}
            style={[styles.seamName, { fontFamily: theme.fonts.strong }]}
          >
            {venue.name}
          </Text>
          <MenuMetaStrip venue={venue} variant="boxed" tableCode={tableCode} compact={compact} />
        </View>
      </View>
    );
  }

  // Default: Photo Grid — full-bleed cover banner edge-to-edge, circular logo overlapping seam.
  const logoSize = compact ? 38 : 54;
  return (
    <View style={{ backgroundColor: sheetBg }}>
      <View style={[styles.hero, { height: bannerHeight, backgroundColor: theme.wash }]}>
        <VenueImage
          url={venue.banner.url}
          alt={venue.banner.alt ?? venue.name}
          style={StyleSheet.absoluteFill}
        />
        {floatingBar}
      </View>
      <View style={{ paddingHorizontal: padH }}>
        <View
          style={[
            styles.logoRing,
            {
              marginTop: -(logoSize / 2 + 2),
              borderColor: sheetBg,
              backgroundColor: theme.surface,
              borderRadius: (logoSize + 6) / 2,
            },
          ]}
        >
          <VenueLogo venue={venue} size={logoSize} />
        </View>
        <Text
          variant={compact ? 'caption' : 'title'}
          accessibilityRole="header"
          numberOfLines={1}
          style={[styles.gridVenueName, { fontFamily: theme.fonts.strong }]}
        >
          {venue.name}
        </Text>
        <MenuMetaStrip venue={venue} variant="inline" tableCode={tableCode} compact={compact} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  floatingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: tokens.space[3],
    zIndex: 2,
  },
  floatingBarPhone: { paddingTop: 38, paddingBottom: tokens.space[2] },
  floatingBarCompact: { padding: 7 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
    paddingVertical: tokens.space[2] + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topBarPhone: { paddingTop: 38, paddingBottom: tokens.space[2] },
  topBarCompact: { paddingVertical: 6 },
  topBarLeft: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  venueTitle: { flexShrink: 1 },
  hero: { overflow: 'hidden', justifyContent: 'space-between' },
  scrim: { backgroundColor: 'rgba(0, 0, 0, 0.48)' },
  heroCenter: {
    alignItems: 'center',
    paddingHorizontal: tokens.space[4],
    paddingBottom: 30,
    gap: 6,
  },
  heroCenterCompact: { paddingBottom: 18, gap: 4 },
  heroName: { color: '#FFFFFF', textAlign: 'center' },
  risingSheet: {
    marginTop: -22,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderCurve: 'continuous',
    paddingTop: tokens.space[3] + 2,
  },
  risingSheetCompact: {
    marginTop: -14,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 8,
  },
  seamBody: { alignItems: 'stretch' },
  seamLogo: { alignSelf: 'center' },
  seamName: { textAlign: 'center', marginTop: tokens.space[2], marginBottom: tokens.space[2] + 2 },
  logoRing: { borderWidth: 3, alignSelf: 'flex-start', overflow: 'hidden' },
  gridVenueName: { marginTop: tokens.space[2], marginBottom: tokens.space[2] },
});
