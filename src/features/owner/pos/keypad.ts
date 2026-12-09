/** A key on the register's cash pad: a digit, the decimal point, or back. */
export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'back';

// Cedis have 100 pesewas, so two digits after the point. Seven before it is GH₵9,999,999,
// far above any bill, and keeps a stuck key from filling the box.
const MAX_DECIMALS = 2;
const MAX_WHOLE = 7;

/** The cash amount typed so far, after one more key. The text is what the cash box shows. */
export function pressKey(text: string, key: KeypadKey): string {
  if (key === 'back') return text.slice(0, -1);
  const [whole = '', decimals] = text.split('.');
  if (key === '.') {
    if (decimals !== undefined) return text;
    return `${whole || '0'}.`;
  }
  if (decimals !== undefined) {
    return decimals.length >= MAX_DECIMALS ? text : text + key;
  }
  if (whole.length >= MAX_WHOLE) return text;
  // "007" reads 7: a zero in front adds nothing.
  return whole === '0' ? key : whole + key;
}
