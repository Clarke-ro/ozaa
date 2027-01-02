import {
  canOpen,
  homeHrefForRole,
  isDisabledNavPath,
  isFocused,
  isSettingsDetailPage,
  isSettingsPage,
  isTabRoot,
  moreGroups,
  navFor,
  navGroups,
  settingsGroups,
  settingsHome,
  settingsSidebarGroups,
  settingsSidebarItemId,
  settingsTabId,
  shouldShowSettingsSidebar,
  sidebarGroups,
  tabsFor,
} from './nav';

test('kitchen sees the log book, kitchen display and stock, plus their own profile', () => {
  expect(navFor('kitchen').map((item) => item.id)).toEqual([
    'activity',
    'kitchen',
    'stock',
    'settings',
  ]);
  expect(tabsFor('kitchen').map((item) => item.id)).toEqual(['kitchen', 'stock']);
});

test('the counter runs Orders; the kitchen display is for owners, managers and cooks', () => {
  expect(navFor('waiter').map((item) => item.id)).toContain('orders');
  expect(navFor('waiter').map((item) => item.id)).not.toContain('kitchen');
  for (const role of ['owner', 'manager'] as const) {
    expect(navFor(role).map((item) => item.id)).toEqual(
      expect.arrayContaining(['orders', 'kitchen']),
    );
  }
});

test('a waiter sees the floor, tickets and register, and not payouts', () => {
  const ids = navFor('waiter').map((item) => item.id);
  expect(ids).toContain('floor');
  expect(ids).toContain('pos');
  expect(ids).not.toContain('payments');
  expect(ids).not.toContain('staff');
});

test('a manager sees the venue tools except payouts and staff', () => {
  const ids = navFor('manager').map((item) => item.id);
  expect(ids).toContain('menu');
  expect(ids).toContain('analytics');
  expect(ids).not.toContain('payments');
  expect(ids).not.toContain('staff');
});

test('with previews on, the owner sees Integrations, the till and staff', () => {
  const ids = navFor('owner', true).map((item) => item.id);
  expect(ids).toContain('integrations');
  expect(ids).toContain('pos');
  expect(ids).toContain('staff');
});

test('setup is not listed (it lives in "Complete your setup") but its link still opens', () => {
  expect(navFor('owner', true).map((item) => item.id)).not.toContain('setup');
  expect(canOpen('owner', '/owner/setup')).toBe(true);
  expect(canOpen('manager', '/owner/setup')).toBe(false);
});

test('the old payout page is gone: payments are set up in Integrations', () => {
  for (const role of ['owner', 'manager', 'waiter', 'kitchen', 'viewer'] as const) {
    expect(navFor(role, true).map((item) => item.id as string)).not.toContain('payments');
  }
});

test('with previews off, nobody sees the sample-data screens', () => {
  for (const role of ['owner', 'manager', 'waiter'] as const) {
    const ids = navFor(role, false).map((item) => item.id);
    for (const preview of ['ai', 'marketing']) {
      expect(ids).not.toContain(preview);
    }
  }
  expect(navFor('owner', true).map((item) => item.id)).toEqual(
    expect.arrayContaining(['ai', 'marketing']),
  );
});

test('stock is for owners, managers and the kitchen; waiters and viewers have none', () => {
  for (const role of ['owner', 'manager', 'kitchen'] as const) {
    expect(navFor(role, false).map((item) => item.id)).toContain('stock');
  }
  for (const role of ['waiter', 'viewer'] as const) {
    expect(navFor(role, true).map((item) => item.id)).not.toContain('stock');
  }
});

test('the register is for front-of-house staff, previews on or off; the kitchen has none', () => {
  for (const role of ['owner', 'manager', 'waiter'] as const) {
    expect(navFor(role, false).map((item) => item.id)).toContain('pos');
  }
  expect(navFor('kitchen', true).map((item) => item.id)).not.toContain('pos');
});

describe('phone tabs', () => {
  test('owners get their main jobs as tabs: today, orders, menu, loyalty', () => {
    expect(tabsFor('owner').map((item) => item.id)).toEqual([
      'dashboard',
      'orders',
      'menu',
      'loyalty',
    ]);
  });

  test('waiters get the floor, orders and register as tabs', () => {
    expect(tabsFor('waiter').map((item) => item.id)).toEqual([
      'dashboard',
      'floor',
      'orders',
      'pos',
    ]);
  });

  test('never more than four tabs, so More always fits as the fifth', () => {
    for (const role of [
      'owner',
      'manager',
      'waiter',
      'kitchen',
      'viewer',
      'staff_scanner',
    ] as const) {
      expect(tabsFor(role).length).toBeLessThanOrEqual(4);
    }
  });

  test('a tab is only offered to roles that can open it', () => {
    for (const role of [
      'owner',
      'manager',
      'waiter',
      'kitchen',
      'viewer',
      'staff_scanner',
    ] as const) {
      for (const tab of tabsFor(role)) expect(tab.roles).toContain(role);
    }
  });
});

describe('More screen groups', () => {
  test('lists everything the role can open that is not already a tab, once', () => {
    const groups = moreGroups('owner');
    const ids = groups.flatMap((group) => group.items.map((item) => item.id));
    const tabs = tabsFor('owner').map((item) => item.id);
    expect(ids.some((id) => tabs.includes(id))).toBe(false);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids, ...tabs].sort()).toEqual(
      navFor('owner')
        .map((item) => item.id)
        .sort(),
    );
  });

  test('drops empty groups', () => {
    expect(moreGroups('kitchen').every((group) => group.items.length > 0)).toBe(true);
  });
});

describe('isTabRoot', () => {
  test('a tab and More have no back button; detail screens do', () => {
    expect(isTabRoot('owner', '/owner')).toBe(true);
    expect(isTabRoot('owner', '/owner/menu')).toBe(true);
    expect(isTabRoot('owner', '/owner/more')).toBe(true);
    expect(isTabRoot('owner', '/owner/branding')).toBe(false);
    expect(isTabRoot('waiter', '/owner/menu')).toBe(false);
  });

  test('a page opened from a tab, such as one order, gets a back button', () => {
    expect(isTabRoot('owner', '/owner/orders/ord_1')).toBe(false);
  });
});

describe('sidebar groups', () => {
  // Sidebar draft B (Clarke, 1 Dec 2026): Main, Service, Growth and Guests, then Settings.
  test('the owner sidebar runs Main, Service, Growth, Guests, Venue, then Account', () => {
    const groups = navGroups('owner').map((entry) => entry.group);
    expect(groups).toEqual(['main', 'service', 'growth', 'guests', 'venue', 'account']);
  });

  test('each group holds the pages the canvas puts there', () => {
    const byGroup = Object.fromEntries(
      navGroups('owner').map((entry) => [entry.group, entry.items.map((item) => item.id)]),
    );
    // Register (POS, Phase 7) is no longer a preview: it sits after Orders (canvas, 2 Dec 2026).
    expect(byGroup.main).toEqual(['dashboard', 'activity', 'orders', 'pos', 'menu']);
    // Ordering sits in Service next to Tables & QR so owners reach pickup/delivery toggles in one tap.
    expect(byGroup.service).toEqual(['floor', 'kitchen', 'stock', 'scan', 'tables', 'ordering']);
    // Sales and Insights are one Analytics page with two tabs (Clarke, 8 Dec 2026).
    expect(byGroup.growth).toEqual(['analytics', 'promos', 'links', 'notice']);
    expect(byGroup.guests).toEqual(['customers', 'loyalty', 'feedback', 'reviews']);
    // Branding moved into Menu Studio; Services & Wi-Fi and Socials live as tabs inside Business.
    // Reservations is feature-flagged off (RESERVATIONS_ENABLED = false).
    expect(byGroup.venue).toEqual(['business']);
    expect(byGroup.account).toEqual(['staff', 'devices', 'integrations', 'billing']);
  });

  test('profile and settings sit behind the owner button, and in More on a phone', () => {
    const sidebar = navGroups('owner').flatMap((entry) => entry.items.map((item) => item.id));
    expect(sidebar).not.toContain('settings');
    const more = moreGroups('waiter').flatMap((entry) => entry.items.map((item) => item.id));
    expect(more).toContain('settings');
  });

  test('only the owner sees billing and integrations', () => {
    for (const role of ['manager', 'waiter', 'kitchen', 'viewer'] as const) {
      const ids = navFor(role).map((item) => item.id);
      expect(ids).not.toContain('billing');
      expect(ids).not.toContain('integrations');
    }
  });

  test('the sidebar and More list every allowed page exactly once', () => {
    for (const role of ['owner', 'manager', 'waiter', 'kitchen'] as const) {
      const ids = navGroups(role, true).flatMap((entry) => entry.items.map((item) => item.id));
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.length).toBe(navFor(role).length);
    }
  });
});

// Settings (Clarke, 30 Nov 2026, updated Stage 2): trimmed venue and account tabs with profile last.
describe('settings', () => {
  test('the sidebar keeps the daily pages and ends on one Settings row', () => {
    expect(sidebarGroups('owner').map((entry) => entry.group)).toEqual([
      'main',
      'service',
      'growth',
      'guests',
    ]);
  });

  test('the settings tabs hold the venue, account and personal pages, in that order', () => {
    const groups = settingsGroups('owner').map((entry) => [
      entry.group,
      entry.items.map((item) => item.id),
    ]);
    expect(groups).toEqual([
      ['venue', ['business']],
      ['account', ['staff', 'devices', 'integrations', 'billing']],
      ['personal', ['settings']],
    ]);
  });

  test('each role sees only its own settings pages, and Settings opens the first', () => {
    expect(settingsHome('owner')).toBe('/owner/business');
    // Managers do not edit business details/locations, so Settings opens Services & Wi-Fi directly.
    expect(settingsHome('manager')).toBe('/owner/services');
    // A waiter only has their own profile.
    expect(settingsGroups('waiter').flatMap((entry) => entry.items.map((i) => i.id))).toEqual([
      'settings',
    ]);
    expect(settingsHome('waiter')).toBe('/owner/settings');
  });

  test('Settings secondary side-panel groups venue, team, money, and personal cleanly by role', () => {
    const ownerGroups = settingsSidebarGroups('owner').map((entry) => [
      entry.group,
      entry.items.map((item) => item.id),
    ]);
    expect(ownerGroups).toEqual([
      ['venue', ['business', 'services', 'socials']],
      ['team', ['staff', 'devices']],
      ['money', ['integrations', 'billing']],
      ['personal', ['settings']],
    ]);

    const managerGroups = settingsSidebarGroups('manager').map((entry) => [
      entry.group,
      entry.items.map((item) => item.id),
    ]);
    expect(managerGroups).toEqual([
      ['venue', ['services', 'socials']],
      ['team', ['devices']],
      ['personal', ['settings']],
    ]);

    for (const role of ['waiter', 'kitchen', 'viewer', 'staff_scanner'] as const) {
      expect(settingsSidebarGroups(role).map((e) => [e.group, e.items.map((i) => i.id)])).toEqual([
        ['personal', ['settings']],
      ]);
    }
  });

  test('maps top-level and nested settings routes to the exact Settings side-panel item', () => {
    expect(settingsSidebarItemId('/owner/business')).toBe('business');
    expect(settingsSidebarItemId('/owner/services')).toBe('services');
    expect(settingsSidebarItemId('/owner/socials')).toBe('socials');
    expect(settingsSidebarItemId('/owner/staff')).toBe('staff');
    expect(settingsSidebarItemId('/owner/staff/stf_1')).toBe('staff');
    expect(settingsSidebarItemId('/owner/devices')).toBe('devices');
    expect(settingsSidebarItemId('/owner/integrations')).toBe('integrations');
    expect(settingsSidebarItemId('/owner/integrations/paystack')).toBe('integrations');
    expect(settingsSidebarItemId('/owner/billing')).toBe('billing');
    expect(settingsSidebarItemId('/owner/settings')).toBe('settings');
    expect(settingsSidebarItemId('/owner/reservations')).toBeNull();
    expect(settingsSidebarItemId('/owner/menu')).toBeNull();
  });

  test('shows the Settings side-panel only on settings routes for roles with multiple settings pages', () => {
    expect(shouldShowSettingsSidebar('owner', '/owner/business')).toBe(true);
    expect(shouldShowSettingsSidebar('owner', '/owner/integrations/paystack')).toBe(true);
    expect(shouldShowSettingsSidebar('owner', '/owner/settings')).toBe(true);
    expect(shouldShowSettingsSidebar('manager', '/owner/services')).toBe(true);
    expect(shouldShowSettingsSidebar('owner', '/owner/menu')).toBe(false);
    expect(shouldShowSettingsSidebar('owner', '/owner/help')).toBe(false);
    // Waiters, kitchen, viewers and scanners only have Profile, so they do not get a 1-item rail.
    for (const role of ['waiter', 'kitchen', 'viewer', 'staff_scanner'] as const) {
      expect(shouldShowSettingsSidebar(role, '/owner/settings')).toBe(false);
    }
  });

  test('knows which pages are settings pages, nested ones too', () => {
    expect(isSettingsPage('/owner/staff')).toBe(true);
    expect(isSettingsPage('/owner/integrations/paystack')).toBe(true);
    expect(isSettingsPage('/owner/settings')).toBe(true);
    expect(isSettingsPage('/owner/services')).toBe(true);
    expect(isSettingsPage('/owner/socials')).toBe(true);
    expect(isSettingsPage('/owner/reservations')).toBe(false);
    expect(isSettingsPage('/owner/branding')).toBe(false);
    expect(isSettingsPage('/owner/menu')).toBe(false);
    expect(isSettingsPage('/owner')).toBe(false);
  });

  test('distinguishes nested settings detail pages from top-level settings tabs', () => {
    expect(isSettingsDetailPage('/owner/integrations/paystack')).toBe(true);
    expect(isSettingsDetailPage('/owner/staff/stf_1')).toBe(true);
    expect(isSettingsDetailPage('/owner/integrations')).toBe(false);
    expect(isSettingsDetailPage('/owner/business')).toBe(false);
    expect(isSettingsDetailPage('/owner/services')).toBe(false);
    expect(isSettingsDetailPage('/owner/orders/ord_1')).toBe(false);
  });

  test('maps consolidated business sub-routes back to the business settings tab', () => {
    expect(settingsTabId('/owner/business')).toBe('business');
    expect(settingsTabId('/owner/services')).toBe('business');
    expect(settingsTabId('/owner/socials')).toBe('business');
    expect(settingsTabId('/owner/integrations/paystack')).toBe('integrations');
    expect(settingsTabId('/owner/reservations')).toBeNull();
    expect(settingsTabId('/owner/menu')).toBeNull();
  });

  test('unlisted routes (branding, services, socials) still open directly for desk staff', () => {
    for (const path of ['/owner/branding', '/owner/services', '/owner/socials']) {
      expect(canOpen('owner', path)).toBe(true);
      expect(canOpen('manager', path)).toBe(true);
      expect(canOpen('waiter', path)).toBe(false);
    }
  });

  test('feature-flagged-off Reservations route is hidden from nav, blocked in canOpen, and flagged for redirect', () => {
    for (const role of [
      'owner',
      'manager',
      'waiter',
      'kitchen',
      'viewer',
      'staff_scanner',
    ] as const) {
      expect(navFor(role, true).map((item) => item.id)).not.toContain('reservations');
      expect(moreGroups(role).flatMap((g) => g.items.map((i) => i.id))).not.toContain(
        'reservations',
      );
      expect(canOpen(role, '/owner/reservations')).toBe(false);
    }
    expect(isDisabledNavPath('/owner/reservations')).toBe(true);
    expect(isDisabledNavPath('/owner/reservations/settings')).toBe(true);
    expect(isDisabledNavPath('/owner/business')).toBe(false);
    expect(isDisabledNavPath('/owner/floor')).toBe(false);
  });
});

describe('homeHrefForRole', () => {
  test('every role lands on a home page it is allowed to open', () => {
    expect(homeHrefForRole('owner')).toBe('/owner');
    expect(homeHrefForRole('manager')).toBe('/owner');
    expect(homeHrefForRole('waiter')).toBe('/owner');
    expect(homeHrefForRole('viewer')).toBe('/owner');
    expect(homeHrefForRole('kitchen')).toBe('/owner/kitchen');
    expect(homeHrefForRole('staff_scanner')).toBe('/owner/scan');

    for (const role of [
      'owner',
      'manager',
      'waiter',
      'kitchen',
      'viewer',
      'staff_scanner',
    ] as const) {
      expect(canOpen(role, homeHrefForRole(role))).toBe(true);
    }
  });
});

describe('canOpen', () => {
  it('lets a role open the pages its nav lists, and nested pages under them', () => {
    expect(canOpen('kitchen', '/owner/kitchen')).toBe(true);
    expect(canOpen('waiter', '/owner/orders/abc')).toBe(true);
    expect(canOpen('kitchen', '/owner/orders')).toBe(false);
    expect(canOpen('kitchen', '/owner/menu')).toBe(false);
  });

  it('keeps More and Help open to every role', () => {
    expect(canOpen('kitchen', '/owner/more')).toBe(true);
    expect(canOpen('staff_scanner', '/owner/help')).toBe(true);
    expect(canOpen('waiter', '/owner/profile')).toBe(true);
  });

  it('blocks owner pages the nav does not know about', () => {
    expect(canOpen('waiter', '/owner/secret')).toBe(false);
  });
});

test('an old link to a moved page has the access of where it moved to', () => {
  // /owner/payments became Integrations (owner only), and its route redirects there.
  expect(canOpen('owner', '/owner/payments')).toBe(true);
  expect(canOpen('manager', '/owner/payments')).toBe(false);
  expect(canOpen('waiter', '/owner/payments')).toBe(false);
});

test('setup is a focused flow: no tab bar or sidebar, on any screen size', () => {
  expect(isFocused('/owner/setup')).toBe(true);
  // The kitchen display fills the tablet: no sidebar or tab bar.
  expect(isFocused('/owner/kitchen')).toBe(true);
  expect(isFocused('/owner')).toBe(false);
  expect(isFocused('/owner/integrations')).toBe(false);
});

test('the old Sales and Insights links open Analytics, for whoever may see it', () => {
  for (const path of ['/owner/sales', '/owner/insights']) {
    expect(canOpen('owner', path)).toBe(true);
    expect(canOpen('manager', path)).toBe(true);
    expect(canOpen('waiter', path)).toBe(false);
  }
  expect(canOpen('waiter', '/owner/analytics')).toBe(false);
});
