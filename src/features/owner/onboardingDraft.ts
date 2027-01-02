import type { BusinessCategory, OnboardingInput } from '@/lib/api/types';
import { parseGhanaPhone } from '@/lib/phone';
import { isValidSlug } from './onboarding';

export type OnboardingTaskId = 'profile' | 'branding' | 'location' | 'ops';
export type HoursPreset = NonNullable<OnboardingInput['hoursPreset']>;
export type OrderChannelChoice = NonNullable<OnboardingInput['orderChannels']>[number];

export type OnboardingDraft = {
  firstName: string;
  venueName: string;
  businessName: string;
  businessTouched: boolean;
  description: string;
  phone: string;
  category: BusinessCategory;
  cuisines: string[];
  accent: string;
  logoDataUrl: string | null;
  coverDataUrl: string | null;
  area: string;
  street: string;
  slug: string;
  slugTouched: boolean;
  hoursPreset: HoursPreset;
  orderChannels: OrderChannelChoice[];
  starterTables: number;
  completed: Record<OnboardingTaskId, boolean>;
};

export const ONBOARDING_TASKS: readonly OnboardingTaskId[] = [
  'profile',
  'branding',
  'location',
  'ops',
];

export const TASK_STEP_COUNTS: Record<OnboardingTaskId, number> = {
  profile: 4,
  branding: 3,
  location: 2,
  ops: 3,
};

export const MENU_TAG_OPTIONS = [
  'Ghanaian',
  'Grills',
  'Continental',
  'Seafood',
  'Breakfast',
  'Snacks',
  'Drinks',
  'Desserts',
] as const;

export const HOURS_PRESETS: readonly HoursPreset[] = [
  'all_day',
  'lunch_dinner',
  'morning_cafe',
  'late_night',
];

export const ORDER_CHANNELS: readonly OrderChannelChoice[] = [
  'qr_tables',
  'counter',
  'online',
  'delivery_apps',
];

export function defaultOnboardingDraft(): OnboardingDraft {
  return {
    firstName: '',
    venueName: '',
    businessName: '',
    businessTouched: false,
    description: '',
    phone: '',
    category: 'restaurant',
    cuisines: [],
    accent: '#D24000',
    logoDataUrl: null,
    coverDataUrl: null,
    area: '',
    street: '',
    slug: '',
    slugTouched: false,
    hoursPreset: 'all_day',
    orderChannels: ['qr_tables', 'counter', 'online'],
    starterTables: 8,
    completed: { profile: false, branding: false, location: false, ops: false },
  };
}

/** Returns the i18n error key for an incomplete onboarding sub-step, or null when valid. */
export function stepErrorKey(
  draft: OnboardingDraft,
  taskId: OnboardingTaskId,
  subStep: number,
): string | null {
  if (taskId === 'profile') {
    if (subStep === 0) {
      return draft.venueName.trim().length >= 2 && draft.businessName.trim().length >= 2
        ? null
        : 'ownerOnboarding.errors.names';
    }
    if (subStep === 1) {
      return parseGhanaPhone(draft.phone) ? null : 'ownerOnboarding.errors.phone';
    }
    return null;
  }
  if (taskId === 'location') {
    if (subStep === 0) {
      return draft.area.trim().length >= 2 ? null : 'ownerOnboarding.errors.area';
    }
    if (subStep === 1) {
      return isValidSlug(draft.slug) ? null : 'ownerOnboarding.errors.slug';
    }
    return null;
  }
  if (taskId === 'ops') {
    if (subStep === 1) {
      return draft.orderChannels.length > 0 ? null : 'ownerOnboarding.errors.channels';
    }
    return null;
  }
  return null;
}

/** Validates one sub-step inside a checklist modal before enabling Next or Save. */
export function isStepValid(
  draft: OnboardingDraft,
  taskId: OnboardingTaskId,
  subStep: number,
): boolean {
  return stepErrorKey(draft, taskId, subStep) === null;
}

export function isDraftReadyToLaunch(draft: OnboardingDraft): boolean {
  return (
    ONBOARDING_TASKS.every((id) => draft.completed[id]) && buildOnboardingPayload(draft) !== null
  );
}

/** Builds the exact OpenAPI OnboardingInput payload, or null if required fields aren't valid yet. */
export function buildOnboardingPayload(draft: OnboardingDraft): OnboardingInput | null {
  const parsedPhone = parseGhanaPhone(draft.phone);
  const businessName = draft.businessName.trim();
  const venueName = draft.venueName.trim();
  const area = draft.area.trim();
  const slug = draft.slug.trim().toLowerCase();
  if (!parsedPhone || businessName.length < 2 || venueName.length < 2 || area.length < 2) {
    return null;
  }
  if (!isValidSlug(slug)) return null;

  const description = draft.description.trim();
  const street = draft.street.trim();
  const firstName = draft.firstName.trim();

  return {
    businessName,
    venueName,
    slug,
    area,
    phone: parsedPhone.phone,
    ...(firstName ? { firstName } : {}),
    ...(description ? { description } : {}),
    ...(street ? { street } : {}),
    category: draft.category,
    ...(draft.cuisines.length > 0 ? { cuisines: draft.cuisines } : {}),
    accent: draft.accent,
    hoursPreset: draft.hoursPreset,
    ...(draft.orderChannels.length > 0 ? { orderChannels: draft.orderChannels } : {}),
    starterTables: Math.max(0, Math.min(40, Math.round(draft.starterTables))),
  };
}
