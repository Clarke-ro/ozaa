import { analyticsTab, periodError, periodReady } from './period';

describe('periodReady', () => {
  it('is ready for any named period', () => {
    expect(periodReady({ range: '30d', from: '', to: '' })).toBe(true);
  });
  it('needs two real dates in order for picked dates', () => {
    expect(periodReady({ range: 'custom', from: '2026-12-01', to: '2026-12-08' })).toBe(true);
    expect(periodReady({ range: 'custom', from: '2026-12-08', to: '2026-12-01' })).toBe(false);
    expect(periodReady({ range: 'custom', from: '2026-12', to: '2026-12-08' })).toBe(false);
  });
});

describe('periodError', () => {
  it('returns null for named ranges or valid custom date ranges', () => {
    expect(periodError({ range: '30d', from: '', to: '' })).toBeNull();
    expect(periodError({ range: 'custom', from: '2026-12-01', to: '2026-12-08' })).toBeNull();
  });

  it('distinguishes empty/incomplete, bad format, and reversed dates', () => {
    expect(periodError({ range: 'custom', from: '', to: '' })).toBe('incomplete');
    expect(periodError({ range: 'custom', from: '2026-12-01', to: '' })).toBe('incomplete');
    expect(periodError({ range: 'custom', from: '12/01/2026', to: '2026-12-08' })).toBe('format');
    expect(periodError({ range: 'custom', from: '2026-12-08', to: '2026-12-01' })).toBe('order');
  });
});

describe('analyticsTab', () => {
  it('opens Guests only when the link asks for it, Sales otherwise', () => {
    expect(analyticsTab('guests')).toBe('guests');
    expect(analyticsTab('sales')).toBe('sales');
    expect(analyticsTab(undefined)).toBe('sales');
    expect(analyticsTab('nonsense')).toBe('sales');
  });
});
