import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { PHONE_FRAME } from '@/theme/palette';
import { useTheme } from '@/ui/theme';

// Realistic iPhone proportions tuned for the Menu Studio and Branding previews.
const PHONE_WIDTH = 364;
const PHONE_HEIGHT = 736;
const BEZEL = 10;
const CORNER = 46;

/** A phone outline in the guest's theme, shared by Menu Studio, Branding, Loyalty and Notices. */
export function PhoneFrame({
  label,
  screenBg,
  children,
}: {
  label: string;
  /** Full-bleed background colour matching the active restaurant template so no edges cut out. */
  screenBg?: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View
      accessibilityLabel={label}
      style={[styles.rim, { borderColor: PHONE_FRAME.rim, backgroundColor: PHONE_FRAME.body }]}
    >
      <View style={[styles.screen, { backgroundColor: screenBg ?? theme.bg }]}>
        {children}
        <View style={styles.islandWrap} pointerEvents="none">
          <View style={styles.island} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rim: {
    width: '100%',
    maxWidth: PHONE_WIDTH,
    height: PHONE_HEIGHT,
    alignSelf: 'center',
    padding: BEZEL,
    borderWidth: 2,
    borderRadius: CORNER,
    borderCurve: 'continuous',
    boxShadow: '0 18px 42px rgba(17, 17, 17, 0.14)',
  },
  screen: {
    flex: 1,
    borderRadius: CORNER - BEZEL - 2,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  islandWrap: {
    position: 'absolute',
    top: 9,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 20,
  },
  island: {
    width: 92,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#000000',
  },
});
