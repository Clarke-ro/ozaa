import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react-native';
import { api } from '@/lib/api';
import { ApiError } from '@/lib/api/errors';
import type { StaffUser } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { SafeScreen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { uploadDataUrl } from './data/uploadImage';
import { CravinsMark } from './kit';
import {
  buildOnboardingPayload,
  defaultOnboardingDraft,
  isDraftReadyToLaunch,
  ONBOARDING_TASKS,
  TASK_STEP_COUNTS,
  type OnboardingDraft,
  type OnboardingTaskId,
} from './onboardingDraft';
import {
  clearOnboardingDraft,
  loadOnboardingDraft,
  saveOnboardingDraft,
} from './onboardingDraftStorage';
import { OnboardingStepModal } from './OnboardingStepModal';

/**
 * Clean Checklist Hub for self-serve restaurant onboarding (Clarke, 10 Dec 2026):
 * spotless pure-white canvas (dark mode aware), Cravins mark top-left, no sign-out button,
 * vertical checklist cards that open unclustered multi-step pop-up modals (Cancel/Back left,
 * Next until the last step then Save closes back to the checklist). Every edit and step click
 * auto-saves locally so refreshing or restarting never wipes progress.
 */
export function OnboardingForm({
  onCreated,
  onSignOut,
}: {
  onCreated: (user: StaffUser) => void;
  onSignOut?: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [draft, setDraft] = useState<OnboardingDraft>(defaultOnboardingDraft);
  const [hydrated, setHydrated] = useState(false);
  const [activeTask, setActiveTask] = useState<OnboardingTaskId | null>(null);
  const [subStep, setSubStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void loadOnboardingDraft().then((saved) => {
      if (!alive) return;
      setDraft(saved);
      setHydrated(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const updateDraft = (patch: Partial<OnboardingDraft>) => {
    setError(null);
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      void saveOnboardingDraft(next);
      return next;
    });
  };

  const openTask = (taskId: OnboardingTaskId) => {
    setActiveTask(taskId);
    setSubStep(0);
  };

  const handleBack = () => {
    void saveOnboardingDraft(draft);
    if (subStep > 0) setSubStep((s) => s - 1);
    else setActiveTask(null);
  };

  const handleNext = () => {
    if (!activeTask) return;
    const total = TASK_STEP_COUNTS[activeTask];
    if (subStep < total - 1) {
      void saveOnboardingDraft(draft);
      setSubStep((s) => s + 1);
      return;
    }
    // Final sub-step: mark this checklist item complete, save draft, and close back to the checklist.
    const nextCompleted = { ...draft.completed, [activeTask]: true };
    updateDraft({ completed: nextCompleted });
    setActiveTask(null);
    setSubStep(0);
  };

  const ready = isDraftReadyToLaunch(draft);

  const launch = async () => {
    const payload = buildOnboardingPayload(draft);
    if (!ready || !payload || busy) return;
    setError(null);
    setBusy(true);
    try {
      const created = await api.ownerOnboard(payload);
      const venueId = created.venues[0]?.venueId;
      // Upload optional logo and cover photo right after the venue exists (best-effort).
      if (venueId && (draft.logoDataUrl || draft.coverDataUrl)) {
        const [logoUp, coverUp] = await Promise.all([
          draft.logoDataUrl ? uploadDataUrl(venueId, 'logo', draft.logoDataUrl) : null,
          draft.coverDataUrl ? uploadDataUrl(venueId, 'banner', draft.coverDataUrl) : null,
        ]);
        const patch: { logoMediaId?: string; bannerMediaId?: string } = {};
        if (logoUp?.ok) patch.logoMediaId = logoUp.mediaId;
        if (coverUp?.ok) patch.bannerMediaId = coverUp.mediaId;
        if (patch.logoMediaId || patch.bannerMediaId) {
          await api.ownerUpdateVenue(venueId, patch).catch(() => undefined);
        }
      }
      await clearOnboardingDraft();
      onCreated(created);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'slug_taken') {
        setError(t('ownerOnboarding.slugTaken'));
      } else if (caught instanceof ApiError && caught.code === 'reserved_slug') {
        setError(t('ownerOnboarding.slugReserved'));
      } else {
        setError(t('ownerOnboarding.failed'));
      }
    } finally {
      setBusy(false);
    }
  };

  const canvasBg = theme.scheme === 'dark' ? theme.bg : theme.surface;

  return (
    <SafeScreen background={canvasBg}>
      <ScrollView
        style={{ backgroundColor: canvasBg }}
        contentContainerStyle={styles.page}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <CravinsMark size={30} />
            <Text style={[styles.brandText, { fontFamily: theme.fonts.strong }]}>
              {t('owner.loginBrand')}
            </Text>
          </View>
          <View style={styles.topActions}>
            {hydrated ? (
              <Text style={[styles.savedNote, { color: theme.meta }]}>
                {t('ownerOnboarding.draftSaved')}
              </Text>
            ) : null}
            {onSignOut ? (
              <Pressable
                accessibilityRole="button"
                onPress={onSignOut}
                style={({ pressed }) => [styles.signOutBtn, pressed && { opacity: 0.6 }]}
              >
                <Text style={[styles.signOutText, { color: theme.muted }]}>
                  {t('ownerOnboarding.signOut')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.column}>
          <View style={styles.head}>
            <Text
              accessibilityRole="header"
              style={[styles.heading, { fontFamily: theme.fonts.strong }]}
            >
              {t('ownerOnboarding.title')}
            </Text>
            <Text style={[styles.subtitle, { color: theme.muted }]}>
              {t('ownerOnboarding.subtitle')}
            </Text>
          </View>

          <View style={styles.list}>
            {ONBOARDING_TASKS.map((taskId) => {
              const done = draft.completed[taskId];
              const title = t(`ownerOnboarding.tasks.${taskId}.title`);
              const desc = t(`ownerOnboarding.tasks.${taskId}.desc`);
              return (
                <Pressable
                  key={taskId}
                  accessibilityRole="button"
                  accessibilityLabel={`${title}, ${done ? t('ownerOnboarding.edit') : t('ownerOnboarding.start')}`}
                  onPress={() => openTask(taskId)}
                  style={({ pressed }) => [
                    styles.row,
                    {
                      backgroundColor: pressed ? theme.wash : theme.surface,
                      borderColor: theme.line,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.circle,
                      done
                        ? { backgroundColor: theme.successTint, borderColor: theme.success }
                        : { backgroundColor: theme.wash, borderColor: theme.line },
                    ]}
                  >
                    {done ? <Check size={14} color={theme.success} strokeWidth={2.6} /> : null}
                  </View>
                  <View style={styles.rowCopy}>
                    <Text style={[styles.rowTitle, { fontFamily: theme.fonts.strong }]}>
                      {title}
                    </Text>
                    <Text style={[styles.rowDesc, { color: theme.meta }]}>{desc}</Text>
                  </View>
                  <Text
                    style={[
                      styles.rowAction,
                      { color: done ? theme.meta : theme.muted, fontFamily: theme.fonts.strong },
                    ]}
                  >
                    {done ? t('ownerOnboarding.edit') : t('ownerOnboarding.start')}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {error ? (
            <Text variant="caption" accessibilityRole="alert" style={{ color: theme.error }}>
              {error}
            </Text>
          ) : null}

          <Button
            label={t('ownerOnboarding.submit')}
            onPress={() => void launch()}
            disabled={!ready}
            loading={busy}
          />
        </View>
      </ScrollView>

      <OnboardingStepModal
        taskId={activeTask}
        subStep={subStep}
        draft={draft}
        onPatch={updateDraft}
        onBack={handleBack}
        onNext={handleNext}
        onClose={() => setActiveTask(null)}
      />
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    paddingHorizontal: tokens.space[6],
    paddingVertical: tokens.space[6],
    gap: tokens.space[8],
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[3],
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  brandText: { fontSize: 16, lineHeight: 22 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[4] },
  savedNote: { fontSize: 12, lineHeight: 16 },
  signOutBtn: { minHeight: 36, justifyContent: 'center' },
  signOutText: { fontSize: 13, lineHeight: 18 },
  column: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    marginVertical: 'auto',
    gap: tokens.space[6],
    paddingBottom: tokens.space[8],
  },
  head: { gap: 6 },
  heading: { fontSize: 26, lineHeight: 32 },
  subtitle: { fontSize: 15, lineHeight: 22 },
  list: { gap: tokens.space[3] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 17,
    paddingHorizontal: tokens.space[5],
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  circle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontSize: 15, lineHeight: 21 },
  rowDesc: { fontSize: 13, lineHeight: 18 },
  rowAction: { fontSize: 13.5, lineHeight: 18 },
});
