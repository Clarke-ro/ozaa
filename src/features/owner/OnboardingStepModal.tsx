import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { SHADOW_INK } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { OnboardingProfileSteps } from './OnboardingProfileSteps';
import { OnboardingSetupSteps } from './OnboardingSetupSteps';
import {
  stepErrorKey,
  TASK_STEP_COUNTS,
  type OnboardingDraft,
  type OnboardingTaskId,
} from './onboardingDraft';

/**
 * Dynamic-height pop-up card sitting over the dimmed onboarding checklist (Clarke, 10 Dec 2026):
 * fixed header with title + "1 of N", scrollable body sized to the step, and fixed footer with
 * Cancel/Back on the left and Next (or Save on the final step) on the right.
 */
export function OnboardingStepModal({
  taskId,
  subStep,
  draft,
  onPatch,
  onBack,
  onNext,
  onClose,
}: {
  taskId: OnboardingTaskId | null;
  subStep: number;
  draft: OnboardingDraft;
  onPatch: (patch: Partial<OnboardingDraft>) => void;
  onBack: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [triedStep, setTriedStep] = useState<string | null>(null);

  if (!taskId) return null;

  const stepKey = `${taskId}:${subStep}`;
  const tried = triedStep === stepKey;
  const totalSteps = TASK_STEP_COUNTS[taskId];
  const isFirst = subStep === 0;
  const isLast = subStep >= totalSteps - 1;
  const errorKey = stepErrorKey(draft, taskId, subStep);
  const title = t(`ownerOnboarding.steps.${taskId}.${subStep}`);
  const wide = taskId === 'profile' && subStep <= 1;

  const patchDraft = (patch: Partial<OnboardingDraft>) => {
    if (tried) setTriedStep(null);
    onPatch(patch);
  };

  const advance = () => {
    if (errorKey) {
      setTriedStep(stepKey);
      return;
    }
    setTriedStep(null);
    onNext();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboard}
      >
        <Pressable
          style={[styles.scrim, { backgroundColor: theme.scrim }]}
          onPress={onClose}
          accessibilityRole="none"
        >
          <Pressable
            accessibilityRole="none"
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.card,
              wide && styles.cardWide,
              {
                backgroundColor: theme.surface,
                borderColor: theme.line,
                shadowOpacity: theme.scheme === 'light' ? 0.18 : 0,
              },
            ]}
          >
            {/* Fixed Header */}
            <View style={[styles.header, { borderBottomColor: theme.line }]}>
              <Text
                accessibilityRole="header"
                style={[styles.title, { color: theme.text, fontFamily: theme.fonts.strong }]}
              >
                {title}
              </Text>
              <Text style={[styles.counter, { color: theme.meta }]}>
                {t('ownerOnboarding.stepCount', { current: subStep + 1, total: totalSteps })}
              </Text>
            </View>

            {/* Dynamic Scrollable Step Body */}
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.body}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {taskId === 'profile' || taskId === 'location' ? (
                <OnboardingProfileSteps
                  taskId={taskId}
                  subStep={subStep}
                  draft={draft}
                  onPatch={patchDraft}
                />
              ) : (
                <OnboardingSetupSteps
                  taskId={taskId}
                  subStep={subStep}
                  draft={draft}
                  onPatch={patchDraft}
                />
              )}
              {tried && errorKey ? (
                <Text
                  variant="caption"
                  accessibilityRole="alert"
                  style={[styles.error, { color: theme.error }]}
                >
                  {t(errorKey)}
                </Text>
              ) : null}
            </ScrollView>

            {/* Fixed Footer: Cancel/Back left, Next/Save right */}
            <View style={[styles.footer, { borderTopColor: theme.line }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(isFirst ? 'ownerOnboarding.cancel' : 'ownerOnboarding.back')}
                onPress={onBack}
                style={({ pressed }) => [
                  styles.cancelBtn,
                  { backgroundColor: pressed ? theme.line : theme.wash },
                ]}
              >
                <Text
                  style={[styles.cancelText, { color: theme.text, fontFamily: theme.fonts.strong }]}
                >
                  {t(isFirst ? 'ownerOnboarding.cancel' : 'ownerOnboarding.back')}
                </Text>
              </Pressable>
              <Button
                label={t(isLast ? 'ownerOnboarding.save' : 'ownerOnboarding.next')}
                size="md"
                onPress={advance}
              />
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  scrim: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: tokens.space[4],
  },
  error: { marginTop: tokens.space[3] },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '85%',
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: SHADOW_INK,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 14 },
    elevation: 6,
  },
  cardWide: { maxWidth: 500 },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: tokens.space[3],
    paddingHorizontal: tokens.space[6],
    paddingTop: tokens.space[5],
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  title: { fontSize: 18, lineHeight: 24, flexShrink: 1 },
  counter: { fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
  scroll: { flexShrink: 1 },
  body: { paddingHorizontal: tokens.space[6], paddingVertical: tokens.space[5] },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[3],
    paddingHorizontal: tokens.space[6],
    paddingVertical: tokens.space[4],
    borderTopWidth: 1,
  },
  cancelBtn: {
    minHeight: 40,
    paddingHorizontal: tokens.space[5],
    borderRadius: tokens.owner.controls.radius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontSize: 14, lineHeight: 20 },
});
