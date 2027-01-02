import Constants from 'expo-constants';

/**
 * Roadmap previews (Stock, Cravins AI, Marketing, Register) show sample data, not the venue's.
 * Off unless PREVIEWS_ENABLED=true at start-up; app.config.ts copies it into `extra`.
 */
export const PREVIEWS_ENABLED: boolean = Constants.expoConfig?.extra?.previewsEnabled === true;

/**
 * Live Paystack keys (real money). Off on purpose and not read from the environment: AGENTS.md
 * says test keys only until Clarke decides otherwise, so turning this on is a code change he approves.
 */
export const LIVE_PAYMENTS_ENABLED = false;

/**
 * WhatsApp order alerts (BUILD.md 4b.18). Off: Integrations shows WhatsApp as "Coming soon". On:
 * the owner can save an alerts number (VenueSettings.whatsappAlerts). Stays off until the server
 * can send WhatsApp messages (Phase 5) and Clarke picks a WhatsApp provider (BUILD.md section 17).
 */
export const WHATSAPP_ALERTS_ENABLED = false;

/**
 * Table reservations UI (Settings > Reservations, Floor bookings tab, guest /reserve).
 * Off until reservations launch; underlying screens, forms, hooks and tests stay in the repo.
 */
export const RESERVATIONS_ENABLED = false;

/**
 * Venue events UI (Business > Services & Wi-Fi row, guest /events).
 * Off until events launch; underlying route and service data stay in the repo.
 */
export const EVENTS_ENABLED = false;

/**
 * Third-party delivery app connectors (Chowdeck, Glovo, Bolt Food, Uber Eats).
 * Off: Integrations shows all four as informational "Coming soon" cards and blocks direct setup
 * sub-routes while keeping all Chowdeck code, hooks and tests intact until delivery apps launch.
 */
export const DELIVERY_APPS_ENABLED = false;

/**
 * Standalone manual "MoMo to your number" (momo_merchant). Off: Paystack handles all Mobile Money
 * networks (MTN MoMo, Telecel Cash, AT Money), so manual MoMo is hidden from Integrations, Mark
 * paid and POS while keeping historical sales reporting and OpenAPI types intact.
 */
export const MANUAL_MOMO_ENABLED = false;

/**
 * In-app guest card checkout box. Off: card payments are accepted through an external physical
 * card machine at the counter (card_machine) rather than inside the guest ordering flow.
 */
export const IN_APP_CARD_ENABLED = false;
