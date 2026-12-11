import { samePath } from './samePath';

test('a path on this app is kept', () => {
  expect(samePath('/mamas-kitchen/pay')).toBe('/mamas-kitchen/pay');
  expect(samePath('/mamas-kitchen/t/12?k=demo')).toBe('/mamas-kitchen/t/12?k=demo');
});

test('anything that could leave the app goes home instead', () => {
  for (const back of [
    undefined,
    '',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/\\/evil.example',
    '\\evil.example',
    '/%5Cevil.example',
    '/%2F/evil.example',
    '/x\nevil',
    'javascript:alert(1)',
  ]) {
    expect(samePath(back)).toBe('/');
  }
});
