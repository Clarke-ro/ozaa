import AsyncStorage from '@react-native-async-storage/async-storage';
import { defaultOnboardingDraft, type OnboardingDraft } from './onboardingDraft';

const DRAFT_KEY = 'cravins.owner.onboarding.draft.v1';

/** Loads the auto-saved onboarding draft so a refresh or app restart never loses progress. */
export async function loadOnboardingDraft(): Promise<OnboardingDraft> {
  try {
    const raw = await AsyncStorage.getItem(DRAFT_KEY);
    if (!raw) return defaultOnboardingDraft();
    const parsed = JSON.parse(raw) as Partial<OnboardingDraft>;
    const base = defaultOnboardingDraft();
    return {
      ...base,
      ...parsed,
      completed: { ...base.completed, ...(parsed.completed ?? {}) },
    };
  } catch {
    return defaultOnboardingDraft();
  }
}

export async function saveOnboardingDraft(draft: OnboardingDraft): Promise<void> {
  try {
    await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Storage quota or private browsing: keep working in memory without blocking signup.
  }
}

export async function clearOnboardingDraft(): Promise<void> {
  try {
    await AsyncStorage.removeItem(DRAFT_KEY);
  } catch {
    // Best-effort cleanup.
  }
}
