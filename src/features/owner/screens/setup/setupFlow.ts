/**
 * Setup (Clarke, 30 Nov 2026, from the Chowdeck-style onboarding): a welcome, then a "Get
 * started" checklist of five steps the owner does in any order. Each step opens on its own, one
 * short question at a time. The screens turn these keys into words.
 */
export const STEPS = ['venue', 'tables', 'menu', 'wifi', 'payments'] as const;
export type Step = (typeof STEPS)[number];

/** One screen inside a step. Only the menu has two: its sections, then a few dishes. */
export type Part = 'venue' | 'tables' | 'sections' | 'dishes' | 'wifi' | 'payments';

export function partsOf(step: Step): Part[] {
  return step === 'menu' ? ['sections', 'dishes'] : [step];
}

export type SetupFacts = {
  venueName: string;
  tableCount: number;
  dishCount: number;
  wifiName: string;
  paystack: boolean;
};

/** Each step, done or not, and how many are done, for the checklist and its progress bar. */
export function checklist(facts: SetupFacts): {
  items: { step: Step; done: boolean }[];
  done: number;
} {
  const done: Record<Step, boolean> = {
    venue: facts.venueName.trim().length > 0,
    tables: facts.tableCount > 0,
    menu: facts.dishCount > 0,
    wifi: facts.wifiName.trim().length > 0,
    // Guests can always pay in person; the step is done once online payments are connected.
    payments: facts.paystack,
  };
  const items = STEPS.map((step) => ({ step, done: done[step] }));
  return { items, done: items.filter((item) => item.done).length };
}

/** A new venue (none or only its name set) sees the welcome until the owner starts. */
export function showWelcome(doneCount: number, started: boolean): boolean {
  return !started && doneCount <= 1;
}

export type DialogFooter = {
  back: boolean;
  /** A plain button that closes the step without saving. */
  skip: boolean;
  /** The one filled button. `connect` opens Integrations; `done` just closes. */
  primary: 'continue' | 'save' | 'connect' | 'done';
};

// The venue's name and tables are needed for table QR codes; the rest can wait.
const OPTIONAL: readonly Step[] = ['menu', 'wifi', 'payments'];

/** The buttons under one part of a step. */
export function dialogFooter(step: Step, part: number, paystack: boolean): DialogFooter {
  const last = part >= partsOf(step).length - 1;
  const skip = OPTIONAL.includes(step) && part === 0;
  if (step === 'payments')
    return paystack
      ? { back: false, skip: false, primary: 'done' }
      : { back: false, skip: true, primary: 'connect' };
  return { back: part > 0, skip, primary: last ? 'save' : 'continue' };
}
