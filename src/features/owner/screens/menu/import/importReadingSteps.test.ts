import { deriveImportSteps } from './importReadingSteps';

describe('deriveImportSteps', () => {
  it('marks step 1 active at low progress', () => {
    const steps = deriveImportSteps({ status: 'queued', progressPercent: 10 });
    expect(steps.map((s) => [s.id, s.state])).toEqual([
      ['reading', 'active'],
      ['extracting', 'pending'],
      ['filling', 'pending'],
      ['review', 'pending'],
    ]);
  });

  it('ticks step 1 done and activates step 2 mid-extraction', () => {
    const steps = deriveImportSteps({ status: 'reading', progressPercent: 45 });
    expect(steps.map((s) => [s.id, s.state])).toEqual([
      ['reading', 'done'],
      ['extracting', 'active'],
      ['filling', 'pending'],
      ['review', 'pending'],
    ]);
  });

  it('ticks first two steps done and activates filling step at 70%', () => {
    const steps = deriveImportSteps({ status: 'reading', progressPercent: 72 });
    expect(steps.map((s) => [s.id, s.state])).toEqual([
      ['reading', 'done'],
      ['extracting', 'done'],
      ['filling', 'active'],
      ['review', 'pending'],
    ]);
  });

  it('marks review active at 92% and all done when ready', () => {
    const almost = deriveImportSteps({ status: 'reading', progressPercent: 92 });
    expect(almost.map((s) => s.state)).toEqual(['done', 'done', 'done', 'active']);

    const ready = deriveImportSteps({ status: 'ready', progressPercent: 100 });
    expect(ready.map((s) => s.state)).toEqual(['done', 'done', 'done', 'done']);
  });
});
