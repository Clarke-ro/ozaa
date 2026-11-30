import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import type { DialogFooter } from './setupFlow';

const PRIMARY: Record<DialogFooter['primary'], string> = {
  continue: 'ownerSetup.continue',
  save: 'ownerSetup.save',
  connect: 'ownerSetup.connect',
  done: 'ownerSetup.done',
};

/**
 * One Setup step, opened over the checklist (design canvas, 30 Nov 2026): the step's name and
 * how far through it you are, one question, then Skip or Back and the one filled button. Centred
 * on a wide screen; the whole screen on a phone.
 */
export function SetupDialog({
  step,
  part,
  parts,
  question,
  footer,
  busy,
  onBack,
  onSkip,
  onPrimary,
  onClose,
  children,
}: {
  step: string;
  part: number;
  parts: number;
  question: string;
  footer: DialogFooter;
  busy: boolean;
  onBack: () => void;
  onSkip: () => void;
  onPrimary: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { wide } = useOwnerLayout();
  return (
    <Modal visible transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.backdrop, wide && { backgroundColor: theme.scrim }]}
      >
        <View
          accessibilityViewIsModal
          style={[
            styles.card,
            { backgroundColor: theme.white },
            wide
              ? styles.cardWide
              : [styles.cardPhone, { paddingTop: insets.top + tokens.space[3] }],
          ]}
        >
          <View style={styles.top}>
            <Text variant="caption" style={[styles.strong, { color: theme.muted }]}>
              {parts > 1 ? t('ownerSetup.part', { step, part: part + 1, total: parts }) : step}
            </Text>
            <View style={[styles.track, { backgroundColor: theme.line }]}>
              <View
                style={[
                  styles.bar,
                  { width: `${((part + 1) / parts) * 100}%`, backgroundColor: theme.fill },
                ]}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              onPress={onClose}
              style={[styles.close, { backgroundColor: theme.wash }]}
            >
              <X size={16} color={theme.text} strokeWidth={2} />
            </Pressable>
          </View>
          <ScrollView
            style={wide ? styles.bodyWide : styles.fill}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
          >
            <Text variant="display-m" accessibilityRole="header">
              {question}
            </Text>
            {children}
          </ScrollView>
          <View
            style={[
              styles.foot,
              {
                borderColor: theme.line,
                paddingBottom: wide ? 0 : insets.bottom + tokens.space[3],
              },
            ]}
          >
            {footer.back ? (
              <Button label={t('owner.back')} tone="ghost" size="md" onPress={onBack} />
            ) : null}
            {footer.skip ? (
              <Button label={t('ownerSetup.skip')} tone="ghost" size="md" onPress={onSkip} />
            ) : null}
            <View style={styles.flex} />
            <Button
              label={t(PRIMARY[footer.primary])}
              size="md"
              loading={busy}
              onPress={onPrimary}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
  flex: { flex: 1 },
  card: { gap: tokens.space[4] },
  cardWide: {
    width: 600,
    maxHeight: '88%',
    borderRadius: tokens.radius.xl,
    padding: tokens.space[6],
  },
  cardPhone: {
    alignSelf: 'stretch',
    flex: 1,
    paddingHorizontal: tokens.space[4],
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  strong: { fontFamily: fontFamily.strong },
  track: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 3 },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyWide: { flexGrow: 0 },
  body: { gap: tokens.space[4], paddingBottom: tokens.space[2] },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: tokens.space[4],
  },
});
