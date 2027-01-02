import { DELIVERY_APPS_ENABLED, WHATSAPP_ALERTS_ENABLED } from '@/lib/features';
import { isIntegrationRouteDisabled } from './integrationRoute';

describe('isIntegrationRouteDisabled', () => {
  test('blocks delivery app and WhatsApp sub-routes while their feature flags are off', () => {
    expect(DELIVERY_APPS_ENABLED).toBe(false);
    expect(WHATSAPP_ALERTS_ENABLED).toBe(false);
    for (const id of ['chowdeck', 'glovo', 'bolt-food', 'uber-eats', 'whatsapp']) {
      expect(isIntegrationRouteDisabled(id)).toBe(true);
    }
  });

  test('never blocks active payment integration routes', () => {
    for (const id of ['paystack', 'fees', 'bank', 'momo']) {
      expect(isIntegrationRouteDisabled(id)).toBe(false);
    }
  });

  test('opens each sub-route cleanly when its feature flag is turned on', () => {
    for (const id of ['chowdeck', 'glovo', 'bolt-food', 'uber-eats']) {
      expect(isIntegrationRouteDisabled(id, { deliveryApps: true, whatsapp: false })).toBe(false);
    }
    expect(isIntegrationRouteDisabled('whatsapp', { deliveryApps: false, whatsapp: true })).toBe(
      false,
    );
  });
});
