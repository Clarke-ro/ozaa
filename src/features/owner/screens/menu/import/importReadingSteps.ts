import type { MenuImportJob } from '@/lib/api/types';

export type ImportStepId = 'reading' | 'extracting' | 'filling' | 'review';
export type ImportStepState = 'done' | 'active' | 'pending';

export type ImportStep = {
  id: ImportStepId;
  state: ImportStepState;
};

const ORDER: readonly ImportStepId[] = ['reading', 'extracting', 'filling', 'review'];

/**
 * Turns a menu import job's status and progress percentage into 4 layered animated steps:
 * 1. Reading menu -> 2. Extracting dishes, photos & prices -> 3. Filling dish fields -> 4. Review.
 */
export function deriveImportSteps(
  job: Pick<MenuImportJob, 'status' | 'progressPercent'>,
): ImportStep[] {
  if (job.status === 'ready') {
    return ORDER.map((id) => ({ id, state: 'done' }));
  }
  const pct = Math.max(0, Math.min(100, job.progressPercent));
  const activeIndex = pct >= 85 ? 3 : pct >= 60 ? 2 : pct >= 30 ? 1 : 0;
  return ORDER.map((id, idx) => ({
    id,
    state: idx < activeIndex ? 'done' : idx === activeIndex ? 'active' : 'pending',
  }));
}
