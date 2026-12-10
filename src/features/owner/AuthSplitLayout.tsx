import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeScreen } from '@/ui/Screen';
import { tokens } from '@/theme/tokens';
import { useTheme } from '@/ui/theme';

const HERO_PHOTO = require('../../../assets/onboarding/jollof.jpg');
const SPLIT_MIN_WIDTH = 860;

/**
 * 50/50 split-screen auth and onboarding layout (Clarke's Reference 1):
 * - Wide screens (>= 860 px): pure white form column on the left, ONE single full-bleed
 *   edge-to-edge food/kitchen photo filling the entire right half (no inset box or card border).
 * - Narrow phones: single clean column with no cropped image clutter.
 */
export function AuthSplitLayout({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const split = width >= SPLIT_MIN_WIDTH;

  return (
    <SafeScreen background={theme.white}>
      <View style={[styles.shell, split && styles.shellSplit, { backgroundColor: theme.white }]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.left}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 24 : 0}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.formWrap}>{children}</View>
          </ScrollView>
        </KeyboardAvoidingView>
        {split ? (
          <View style={styles.right} accessible={false}>
            <Image
              source={HERO_PHOTO}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              accessible={false}
            />
          </View>
        ) : null}
      </View>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  shellSplit: { flexDirection: 'row' },
  left: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: tokens.space[6],
    paddingVertical: tokens.space[8],
  },
  formWrap: { width: '100%', maxWidth: 420 },
  // Edge-to-edge full-bleed photo filling the entire right half (no inset box or card padding).
  right: { flex: 1, position: 'relative', overflow: 'hidden' },
});
