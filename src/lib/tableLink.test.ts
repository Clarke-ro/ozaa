import { tableKeyFromLink, tableLink } from './tableLink';

test('a table QR opens that table, with its key, on the site the app runs on', () => {
  expect(tableLink('https://cravins-app.vercel.app', 'mamas-kitchen', '12', 'Abc_9-x')).toBe(
    'https://cravins-app.vercel.app/mamas-kitchen/t/12?k=Abc_9-x',
  );
  expect(tableLink('https://cravins.app/', 'bean-there', '7', 'k1')).toBe(
    'https://cravins.app/bean-there/t/7?k=k1',
  );
});

test('an odd table code or key is made safe for a link', () => {
  expect(tableLink('https://x.app', 'v', 'A 1', 'a b')).toBe('https://x.app/v/t/A%201?k=a%20b');
});

test('the key reads back from the address the QR code opened', () => {
  expect(tableKeyFromLink('Abc_9-x')).toBe('Abc_9-x');
  expect(tableKeyFromLink(['Abc_9-x', 'other'])).toBe('Abc_9-x');
  expect(tableKeyFromLink(undefined)).toBeNull();
  expect(tableKeyFromLink('')).toBeNull();
  expect(tableKeyFromLink('not a key!')).toBeNull();
  expect(tableKeyFromLink('x'.repeat(80))).toBeNull();
});
