import { matchesSearch } from './feedbackSearch';

const note = {
  text: 'The soup was cold',
  contactName: 'Kofi Mensah',
  contactPhone: '+233 24 123 4567',
};

describe('matchesSearch', () => {
  it('matches the note, any case', () => {
    expect(matchesSearch(note, 'COLD')).toBe(true);
  });
  it('matches the guest name', () => {
    expect(matchesSearch(note, 'kofi')).toBe(true);
  });
  it('matches the phone by its digits, however it was typed', () => {
    // Ghana numbers are stored as +233; owners type them the local way, starting with 0.
    expect(matchesSearch(note, '024 123')).toBe(true);
    expect(matchesSearch(note, '055')).toBe(false);
    expect(matchesSearch(note, '24123')).toBe(true);
    expect(matchesSearch(note, '24 1234')).toBe(true);
  });
  it('matches everything when the search is empty', () => {
    expect(matchesSearch(note, '   ')).toBe(true);
  });
  it('copes with a note that left no name or phone', () => {
    expect(matchesSearch({ text: 'Lovely', contactName: null, contactPhone: null }, '024')).toBe(
      false,
    );
  });
});
