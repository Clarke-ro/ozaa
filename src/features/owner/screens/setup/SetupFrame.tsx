import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tokens } from '@/theme/tokens';
import { IconButton } from '@/ui/IconButton';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';

// The frosted card: wide enough for four kind tiles in a row.
const CARD = 760;

/**
 * Setup's own page (Clarke, 1 Dec 2026, from his onboarding examples): a food photo fills the
 * screen and changes with the kind of place picked; a thin bar per step runs across the top, white
 * once done; everything else sits on one frosted card. No tab bar or sidebar (OwnerChrome hides
 * them for focused pages), so Close is the only way out.
 */
export function SetupFrame({
  backdrop,
  steps,
  children,
  footer,
}: {
  /** The photo behind the card (a bundled image). */
  backdrop: number;
  /** One bar per step across the top. */
  steps: { label: string; done: boolean }[];
  children: ReactNode;
  footer?: ReactNode;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { wide, gutter } = useOwnerLayout();
  const column = { maxWidth: CARD + gutter * 2, paddingHorizontal: gutter };
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.fill, { backgroundColor: theme.black }]}
    >
      {/* A short fade between photos when the kind changes. */}
      <Image
        source={backdrop}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={400}
      />
      {/* A light shade, so the white step labels read on any photo. */}
      <View style={[StyleSheet.absoluteFill, styles.shade]} />
      <View style={[styles.top, column, { paddingTop: insets.top + tokens.space[3] }]}>
        <View style={styles.steps}>
          {steps.map((step) => (
            <View key={step.label} style={styles.step}>
              <View style={[styles.bar, step.done ? styles.barDone : styles.barTodo]} />
              {wide ? (
                <Text style={[styles.label, { color: theme.white }]} numberOfLines={1}>
                  {step.label}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
        <IconButton
          label={t('common.close')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/owner'))}
        >
          <X size={22} color={theme.ink} />
        </IconButton>
      </View>
      <ScrollView
        contentContainerStyle={[styles.page, column]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View
          style={[
            styles.card,
            wide ? styles.cardWide : styles.cardPhone,
            { backgroundColor: theme.surface },
          ]}
        >
          {children}
        </View>
      </ScrollView>
      {footer}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shade: { backgroundColor: 'rgba(17, 17, 17, 0.22)' },
  top: {
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
  },
  steps: { flex: 1, flexDirection: 'row', gap: tokens.space[2] },
  step: { flex: 1, gap: tokens.space[2] },
  bar: { height: 4, borderRadius: 2 },
  barDone: { backgroundColor: 'rgba(255, 255, 255, 1)' },
  barTodo: { backgroundColor: 'rgba(255, 255, 255, 0.4)' },
  // White on the shaded photo; the shadow keeps it legible over bright food.
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: fontFamily.strong,
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowRadius: 6,
  },
  page: {
    width: '100%',
    alignSelf: 'center',
    paddingTop: tokens.space[6],
    paddingBottom: tokens.space[16],
  },
  // Solid, so text on it keeps full contrast; the photo shows around it.
  card: {
    borderRadius: tokens.radius.xl,
    borderCurve: 'continuous',
    boxShadow: '0 24px 60px rgba(0, 0, 0, 0.25)',
  },
  cardWide: { padding: tokens.space[10] },
  cardPhone: { padding: tokens.space[5] },
});
