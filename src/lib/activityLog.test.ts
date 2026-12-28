import {
  ACTIVITY_CATEGORIES,
  canLogShiftNote,
  decodeActivityCursor,
  encodeActivityCursor,
  shiftNoteAction,
  shiftNoteTitle,
  trimLogText,
  visibleCategoriesForRole,
} from './activityLog';

describe('activityLog role visibility and permissions', () => {
  it('gives owner, manager and viewer all 9 categories', () => {
    for (const role of ['owner', 'manager', 'viewer'] as const) {
      expect(visibleCategoriesForRole(role)).toEqual(ACTIVITY_CATEGORIES);
    }
  });

  it('hides settings from waiters, limits kitchen to operational domains, and blocks scanners', () => {
    expect(visibleCategoriesForRole('waiter')).not.toContain('settings');
    expect(visibleCategoriesForRole('waiter')).toContain('payment');
    expect(visibleCategoriesForRole('kitchen')).toEqual(['shift', 'order', 'menu', 'stock']);
    expect(visibleCategoriesForRole('staff_scanner')).toEqual([]);
  });

  it('allows active staff roles to log shift notes and blocks viewer/scanner', () => {
    expect(canLogShiftNote('owner')).toBe(true);
    expect(canLogShiftNote('manager')).toBe(true);
    expect(canLogShiftNote('waiter')).toBe(true);
    expect(canLogShiftNote('kitchen')).toBe(true);
    expect(canLogShiftNote('viewer')).toBe(false);
    expect(canLogShiftNote('staff_scanner')).toBe(false);
  });
});

describe('activity cursor encoding', () => {
  it('round-trips a valid cursor and rejects malformed inputs', () => {
    const cursor = { occurredAt: '2026-12-28T10:15:00.000Z', id: 'log_abc123' };
    const encoded = encodeActivityCursor(cursor);
    expect(decodeActivityCursor(encoded)).toEqual(cursor);
    expect(decodeActivityCursor('')).toBeNull();
    expect(decodeActivityCursor('not-valid-base64!!!')).toBeNull();
    expect(decodeActivityCursor(btoa(JSON.stringify({ o: 'bad-date', i: 'log_1' })))).toBeNull();
    expect(
      decodeActivityCursor(btoa(JSON.stringify({ o: '2026-12-28T10:00:00Z', i: 'bad_id' }))),
    ).toBeNull();
  });
});

describe('shift notes and trimming', () => {
  it('maps shift note kinds to dot-delimited actions and titles', () => {
    expect(shiftNoteAction('shift_start')).toBe('shift.start');
    expect(shiftNoteAction('handover')).toBe('shift.handover');
    expect(shiftNoteTitle('shift_end', 'Ama')).toBe('Shift ended · Ama');
    expect(shiftNoteTitle('note', null)).toBe('Shift note');
  });

  it('normalizes whitespace and truncates long text cleanly', () => {
    expect(trimLogText('  hello   world  ')).toBe('hello world');
    expect(trimLogText('   ')).toBeNull();
    expect(trimLogText('a'.repeat(20), 10)).toBe('aaaaaaaaa…');
  });
});
