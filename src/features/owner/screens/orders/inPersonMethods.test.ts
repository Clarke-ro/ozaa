import { MANUAL_MOMO_ENABLED } from '@/lib/features';
import { inPersonMethods } from './inPersonMethods';

describe('inPersonMethods', () => {
  test('manual MoMo is off by default so standalone MoMo to your number never shows', () => {
    expect(MANUAL_MOMO_ENABLED).toBe(false);
    expect(
      inPersonMethods({
        online: true,
        cash: true,
        cardMachine: true,
        bankTransfer: { bankName: 'GCB', accountName: 'Mama', accountNumber: '1234567890' },
        momo: { network: 'mtn', number: '+233241234567', name: 'Mama' },
      }),
    ).toEqual(['cash', 'card_machine', 'bank_transfer']);
  });

  test('defaults to cash while venue payment methods are still loading', () => {
    expect(inPersonMethods(undefined)).toEqual(['cash']);
  });

  test('omits cash when disabled and another in-person method is on', () => {
    expect(
      inPersonMethods({
        online: true,
        cash: false,
        cardMachine: true,
        bankTransfer: null,
        momo: null,
      }),
    ).toEqual(['card_machine']);
  });

  test('falls back to cash when all manual methods are off so staff can still settle', () => {
    expect(
      inPersonMethods({
        online: false,
        cash: false,
        cardMachine: false,
        bankTransfer: null,
        momo: null,
      }),
    ).toEqual(['cash']);
  });

  test('includes momo_merchant only when manualMomo flag is explicitly enabled', () => {
    expect(
      inPersonMethods(
        {
          online: false,
          cash: true,
          cardMachine: false,
          bankTransfer: null,
          momo: { network: 'mtn', number: '+233241234567', name: 'Mama' },
        },
        { manualMomo: true },
      ),
    ).toEqual(['cash', 'momo_merchant']);
  });
});
