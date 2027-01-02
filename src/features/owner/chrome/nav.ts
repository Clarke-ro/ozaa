import type { StaffRole } from '@/features/orders';
import { PREVIEWS_ENABLED, RESERVATIONS_ENABLED } from '@/lib/features';

export type OwnerNavId =
  | 'dashboard'
  | 'activity'
  | 'floor'
  | 'orders'
  | 'menu'
  | 'loyalty'
  | 'feedback'
  | 'services'
  | 'reviews'
  | 'socials'
  | 'links'
  | 'tables'
  | 'branding'
  | 'staff'
  | 'analytics'
  | 'setup'
  | 'stock'
  | 'kitchen'
  | 'pos'
  | 'ai'
  | 'marketing'
  | 'scan'
  | 'devices'
  | 'business'
  | 'settings'
  | 'categories'
  | 'notice'
  | 'customers'
  | 'promos'
  | 'integrations'
  | 'billing'
  | 'ordering'
  | 'reservations';

// The sidebar groups, top to bottom. `personal` (your profile and settings) isn't in the list:
// it sits behind the owner button at the bottom of the sidebar, and in More on a phone.
// Sidebar draft B (Clarke, 1 Dec 2026): daily work in Main, the room in Service, selling more in
// Growth, then Guests. Venue, account and personal sit behind the Settings row.
export type NavGroup =
  'main' | 'service' | 'growth' | 'guests' | 'venue' | 'account' | 'personal' | 'previews';

export type OwnerNavItem = {
  id: OwnerNavId;
  href: string;
  roles: readonly StaffRole[];
  group: NavGroup;
  /** A roadmap preview on sample data. Only shown when PREVIEWS_ENABLED is true. */
  preview?: true;
  /** May be opened (from a link) but isn't listed: Setup is reached from "Complete your setup". */
  unlisted?: true;
  /** Feature-flagged off: hidden from every nav list and redirected away if entered directly. */
  disabled?: boolean;
};

const FRONT: readonly StaffRole[] = ['owner', 'manager', 'waiter'];
const DESK: readonly StaffRole[] = ['owner', 'manager'];
const ALL: readonly StaffRole[] = [
  'owner',
  'manager',
  'waiter',
  'kitchen',
  'viewer',
  'staff_scanner',
];

// Order here is the order in the sidebar and inside each More group.
export const OWNER_NAV: readonly OwnerNavItem[] = [
  {
    id: 'dashboard',
    href: '/owner',
    roles: ['owner', 'manager', 'waiter', 'viewer'],
    group: 'main',
  },
  {
    id: 'activity',
    href: '/owner/activity',
    roles: ['owner', 'manager', 'waiter', 'kitchen', 'viewer'],
    group: 'main',
  },
  // The counter takes orders in and hands them out; the kitchen cooks on its own screen.
  { id: 'orders', href: '/owner/orders', roles: FRONT, group: 'main' },
  // The register (POS, Phase 7): counter orders, cash and receipts.
  { id: 'pos', href: '/owner/pos', roles: FRONT, group: 'main' },
  { id: 'menu', href: '/owner/menu', roles: DESK, group: 'main' },
  { id: 'floor', href: '/owner/floor', roles: FRONT, group: 'service' },
  // The kitchen display (Phase 9): full screen, for a tablet on the pass.
  {
    id: 'kitchen',
    href: '/owner/kitchen',
    roles: ['owner', 'manager', 'kitchen'],
    group: 'service',
  },
  // Stock (Phase 8): the kitchen records waste and counts.
  {
    id: 'stock',
    href: '/owner/stock',
    roles: ['owner', 'manager', 'kitchen'],
    group: 'service',
  },
  {
    id: 'scan',
    href: '/owner/scan',
    roles: ['owner', 'manager', 'waiter', 'staff_scanner'],
    group: 'service',
  },
  { id: 'tables', href: '/owner/tables', roles: DESK, group: 'service' },
  // Pickup, delivery and table-to-kitchen routing sit beside Tables & QR for quick service toggles.
  { id: 'ordering', href: '/owner/ordering', roles: DESK, group: 'service' },
  // Sales (money) and Insights (guests) as one page with two tabs (Clarke, 8 Dec 2026).
  { id: 'analytics', href: '/owner/analytics', roles: DESK, group: 'growth' },
  { id: 'promos', href: '/owner/promos', roles: DESK, group: 'growth' },
  { id: 'links', href: '/owner/links', roles: DESK, group: 'growth' },
  { id: 'notice', href: '/owner/notice', roles: DESK, group: 'growth' },
  { id: 'customers', href: '/owner/customers', roles: DESK, group: 'guests' },
  { id: 'loyalty', href: '/owner/loyalty', roles: FRONT, group: 'guests' },
  { id: 'feedback', href: '/owner/feedback', roles: DESK, group: 'guests' },
  { id: 'reviews', href: '/owner/reviews', roles: DESK, group: 'guests' },
  // Business holds Details & Hours (owner only) plus Services & Wi-Fi and Socials (owner + manager).
  { id: 'business', href: '/owner/business', roles: DESK, group: 'venue' },
  // Branding moved into Menu Studio; keep direct /owner/branding working for mobile & old links.
  { id: 'branding', href: '/owner/branding', roles: DESK, group: 'main', unlisted: true },
  // Services & Wi-Fi and Socials now live as sub-tabs inside Business; direct links stay open.
  { id: 'services', href: '/owner/services', roles: DESK, group: 'venue', unlisted: true },
  { id: 'socials', href: '/owner/socials', roles: DESK, group: 'venue', unlisted: true },
  // Booking length, hold time and deposits (BUILD.md 9b.2). Hidden while RESERVATIONS_ENABLED is off.
  {
    id: 'reservations',
    href: '/owner/reservations',
    roles: DESK,
    group: 'venue',
    disabled: !RESERVATIONS_ENABLED,
  },
  { id: 'staff', href: '/owner/staff', roles: ['owner'], group: 'account' },
  { id: 'devices', href: '/owner/devices', roles: DESK, group: 'account' },
  { id: 'integrations', href: '/owner/integrations', roles: ['owner'], group: 'account' },
  { id: 'billing', href: '/owner/billing', roles: ['owner'], group: 'account' },
  // Everyone signed in has a profile; the page shows only the parts their role may change.
  { id: 'settings', href: '/owner/settings', roles: ALL, group: 'personal' },
  { id: 'setup', href: '/owner/setup', roles: ['owner'], group: 'account', unlisted: true },
  { id: 'ai', href: '/owner/ai', roles: DESK, group: 'previews', preview: true },
  { id: 'marketing', href: '/owner/marketing', roles: DESK, group: 'previews', preview: true },
];

export const NAV_GROUPS: readonly NavGroup[] = [
  'main',
  'service',
  'growth',
  'guests',
  'venue',
  'account',
  'personal',
  'previews',
];

// Four tabs at most, so "More" always fits as the fifth (HIG: 3 to 5 tabs).
// Owners and managers run the venue (menu, loyalty); waiters work the floor.
const TABS: Record<StaffRole, readonly OwnerNavId[]> = {
  owner: ['dashboard', 'orders', 'menu', 'loyalty'],
  manager: ['dashboard', 'orders', 'menu', 'loyalty'],
  waiter: ['dashboard', 'floor', 'orders', 'pos'],
  kitchen: ['kitchen', 'stock'],
  viewer: ['dashboard'],
  staff_scanner: ['scan'],
};

/** Every listed page this person may open. Unlisted pages still open from links (see canOpen). */
export function navFor(role: StaffRole, previews: boolean = PREVIEWS_ENABLED): OwnerNavItem[] {
  return OWNER_NAV.filter(
    (item) =>
      !item.disabled && item.roles.includes(role) && !item.unlisted && (previews || !item.preview),
  );
}

export function tabsFor(role: StaffRole): OwnerNavItem[] {
  const allowed = navFor(role);
  return TABS[role].flatMap((id) => allowed.filter((item) => item.id === id));
}

export function moreGroups(role: StaffRole): { group: NavGroup; items: OwnerNavItem[] }[] {
  const tabs = new Set(TABS[role]);
  return navGroups(role, true)
    .map(({ group, items }) => ({
      group,
      items: items.filter((item) => !tabs.has(item.id)),
    }))
    .filter((entry) => entry.items.length > 0);
}

/**
 * The sidebar list, in groups. Empty groups are dropped. `personal` is left out by default:
 * the sidebar reaches it through the owner button; More on a phone lists it (withPersonal).
 */
export function navGroups(
  role: StaffRole,
  withPersonal = false,
): { group: NavGroup; items: OwnerNavItem[] }[] {
  const allowed = navFor(role);
  return NAV_GROUPS.filter((group) => withPersonal || group !== 'personal')
    .map((group) => ({
      group,
      items: allowed.filter((item) => item.group === group),
    }))
    .filter((entry) => entry.items.length > 0);
}

// Settings (Clarke, 30 Nov 2026, as Chowdeck): these groups leave the sidebar for one Settings
// row; the settings pages list them in tabs across the top. More on a phone keeps them grouped.
const SETTINGS_GROUPS: readonly NavGroup[] = ['venue', 'account', 'personal'];

/** The sidebar's groups: the daily pages. Settings follows them as one row. */
export function sidebarGroups(role: StaffRole): { group: NavGroup; items: OwnerNavItem[] }[] {
  return navGroups(role).filter((entry) => !SETTINGS_GROUPS.includes(entry.group));
}

/** The settings tabs, in groups: venue pages, then team and money, then your own profile. */
export function settingsGroups(role: StaffRole): { group: NavGroup; items: OwnerNavItem[] }[] {
  return navGroups(role, true).filter((entry) => SETTINGS_GROUPS.includes(entry.group));
}

export type SettingsPanelGroup = 'venue' | 'team' | 'money' | 'personal';

export type SettingsPanelSection = {
  group: SettingsPanelGroup;
  items: OwnerNavItem[];
};

// Secondary Settings side-panel structure (Clarke, 2 Jan 2027): Venue holds Business (owner only),
// Services & Wi-Fi and Social links directly; Team & devices and Payments & plan separate staff/
// hardware from money; Personal holds your own profile.
const SETTINGS_PANEL_SPEC: readonly {
  group: SettingsPanelGroup;
  entries: readonly { id: OwnerNavId; roles?: readonly StaffRole[] }[];
}[] = [
  {
    group: 'venue',
    entries: [
      { id: 'business', roles: ['owner'] },
      { id: 'services' },
      { id: 'socials' },
      { id: 'reservations' },
    ],
  },
  {
    group: 'team',
    entries: [{ id: 'staff' }, { id: 'devices' }],
  },
  {
    group: 'money',
    entries: [{ id: 'integrations' }, { id: 'billing' }],
  },
  {
    group: 'personal',
    entries: [{ id: 'settings' }],
  },
];

/**
 * Grouped destinations for the wide Settings secondary side-panel, filtered by role and feature
 * flags. Empty groups are dropped.
 */
export function settingsSidebarGroups(role: StaffRole): SettingsPanelSection[] {
  return SETTINGS_PANEL_SPEC.map(({ group, entries }) => ({
    group,
    items: entries.flatMap(({ id, roles }) => {
      const item = OWNER_NAV.find((entry) => entry.id === id);
      if (!item || item.disabled) return [];
      const allowedRoles = roles ?? item.roles;
      return allowedRoles.includes(role) ? [item] : [];
    }),
  })).filter((section) => section.items.length > 0);
}

/** Exact item in the Settings side-panel that owns this route (including nested detail screens). */
export function settingsSidebarItemId(pathname: string): OwnerNavId | null {
  const item = OWNER_NAV.find(
    (entry) =>
      !entry.disabled && SETTINGS_GROUPS.includes(entry.group) && matches(pathname, entry.href),
  );
  return item?.id ?? null;
}

/**
 * True when the wide Settings secondary side-panel should appear beside the main sidebar: on any
 * Settings page for roles that can open more than one Settings destination.
 */
export function shouldShowSettingsSidebar(role: StaffRole, pathname: string): boolean {
  if (!isSettingsPage(pathname)) return false;
  const total = settingsSidebarGroups(role).reduce((sum, section) => sum + section.items.length, 0);
  return total > 1;
}

/** Where the Settings row goes: the first settings page this person may open. */
export function settingsHome(role: StaffRole): string {
  return settingsSidebarGroups(role)[0]?.items[0]?.href ?? '/owner/settings';
}

/** Where each role lands after sign-in or when blocked from a page it cannot open. */
export function homeHrefForRole(role: StaffRole): string {
  if (role === 'kitchen') return '/owner/kitchen';
  if (role === 'staff_scanner') return '/owner/scan';
  return '/owner';
}

export function isSettingsPage(pathname: string): boolean {
  return OWNER_NAV.some(
    (item) =>
      !item.disabled && SETTINGS_GROUPS.includes(item.group) && matches(pathname, item.href),
  );
}

/**
 * True on a nested settings detail page (e.g. /owner/integrations/paystack or /owner/staff/id)
 * so desktop headers keep that sub-page's own title instead of replacing it with "Settings".
 */
export function isSettingsDetailPage(pathname: string): boolean {
  return OWNER_NAV.some(
    (item) =>
      !item.disabled &&
      SETTINGS_GROUPS.includes(item.group) &&
      pathname.startsWith(`${item.href}/`),
  );
}

/** Which top-level settings tab owns this route (services & socials roll up under business). */
export function settingsTabId(pathname: string): OwnerNavId | null {
  const item = OWNER_NAV.find(
    (entry) =>
      !entry.disabled && SETTINGS_GROUPS.includes(entry.group) && matches(pathname, entry.href),
  );
  if (!item) return null;
  if (item.id === 'services' || item.id === 'socials') return 'business';
  return item.id;
}

/** True when a route is intentionally turned off by a feature flag and should redirect home. */
export function isDisabledNavPath(pathname: string): boolean {
  return OWNER_NAV.some((item) => Boolean(item.disabled) && matches(pathname, item.href));
}

function matches(pathname: string, href: string): boolean {
  if (href === '/owner') return pathname === '/owner';
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Tabs and More sit at the root of the stack, so they get no back button. A page opened from a
 * tab (one order under Orders) is not the tab itself, so it does.
 */
export function isTabRoot(role: StaffRole, pathname: string): boolean {
  if (pathname === '/owner/more') return true;
  return tabsFor(role).some((item) => pathname === item.href);
}

export function isCurrent(pathname: string, href: string): boolean {
  return matches(pathname, href);
}

// Pages every signed-in person may open: the More list, Help and their own profile.
const OPEN_TO_ALL = ['/owner/more', '/owner/help', '/owner/profile'];

/** Pages that moved. An old link keeps working for whoever may open the new page; its route redirects. */
const MOVED: Readonly<Record<string, string>> = {
  // The payout page went with the split model; payments are set up in Integrations (2026-11-08).
  '/owner/payments': '/owner/integrations',
  // Sections are edited on the Menu page (canvas redesign).
  '/owner/categories': '/owner/menu',
  // Sales and Insights became the two tabs of Analytics (Clarke, 8 Dec 2026).
  '/owner/sales': '/owner/analytics',
  '/owner/insights': '/owner/analytics',
  // Notifications became the Restaurant Log Book.
  '/owner/notifications': '/owner/activity',
};

export function canOpen(role: StaffRole, pathname: string): boolean {
  const moved = MOVED[pathname];
  if (moved) return canOpen(role, moved);
  if (OPEN_TO_ALL.includes(pathname)) return true;
  const item = OWNER_NAV.find((entry) => matches(pathname, entry.href));
  // A page missing from OWNER_NAV, or turned off by a feature flag, stays closed.
  if (!item || item.disabled) return false;
  return item.roles.includes(role);
}

/** Pages shown on their own, with no tab bar or sidebar, so the owner finishes one job. */
const FOCUSED: readonly string[] = ['/owner/setup', '/owner/kitchen'];

export function isFocused(pathname: string): boolean {
  return FOCUSED.includes(pathname);
}
