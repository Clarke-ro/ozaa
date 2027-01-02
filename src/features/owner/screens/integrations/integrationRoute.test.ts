import {
  DELIVERY_APPS_ENABLED,
  MANUAL_MOMO_ENABLED,
  WHATSAPP_ALERTS_ENABLED,
} from '@/lib/features';
import { isIntegrationRouteDisabled } from './integrationRoute';

describe('isIntegrationRouteDisabled', () => {
  test('blocks delivery apps, WhatsApp, and manual MoMo routes while their flags are off', () => {
    expect(DELIVERY_APPS_ENABLED).toBe(false);
    expect(WHATSAPP_ALERTS_ENABLED).toBe(false);
    expect(MANUAL_MOMO_ENABLED).toBe(false);
    for (const id of ['chowdeck', 'glovo', 'bolt-food', 'uber-eats', 'whatsapp', 'momo']) {
      expect(isIntegrationRouteDisabled(id)).toBe(true);
    }
  });

  test('never blocks active payment integration routes', () => {
    for (const id of ['paystack', 'fees', 'bank']) {
      expect(isIntegrationRouteDisabled(id)).toBe(false);
    }
  });

  test('opens each sub-route cleanly when its feature flag is turned on', () => {
    for (const id of ['chowdeck', 'glovo', 'bolt-food', 'uber-eats']) {
      expect(
        isIntegrationRouteDisabled(id, { deliveryApps: true, whatsapp: false, manualMomo: false }),
      ).toBe(false);
    }
    expect(
      isIntegrationRouteDisabled('whatsapp', {
        deliveryApps: false,
        whatsapp: true,
        manualMomo: false,
      }),
    ).toBe(false);
    expect(
      isIntegrationRouteDisabled('momo', {
        deliveryApps: false,
        whatsapp: false,
        manualMomo: true,
      }),
    ).toBe(false);
  });
});
