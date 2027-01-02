import {
  DELIVERY_APPS_ENABLED,
  MANUAL_MOMO_ENABLED,
  WHATSAPP_ALERTS_ENABLED,
} from '@/lib/features';

const DELIVERY_IDS: ReadonlySet<string> = new Set(['chowdeck', 'glovo', 'bolt-food', 'uber-eats']);

/**
 * True when an integration sub-route (/owner/integrations/[id]) is turned off behind a feature
 * flag and should redirect back to /owner/integrations instead of opening a setup or dead-end page.
 */
export function isIntegrationRouteDisabled(
  id: string,
  flags: { deliveryApps: boolean; whatsapp: boolean; manualMomo: boolean } = {
    deliveryApps: DELIVERY_APPS_ENABLED,
    whatsapp: WHATSAPP_ALERTS_ENABLED,
    manualMomo: MANUAL_MOMO_ENABLED,
  },
): boolean {
  if (!flags.deliveryApps && DELIVERY_IDS.has(id)) return true;
  if (!flags.whatsapp && id === 'whatsapp') return true;
  if (!flags.manualMomo && id === 'momo') return true;
  return false;
}
