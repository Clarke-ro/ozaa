import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useOwnerSession } from '@/features/session';
import { useGoTo } from './NavRow';
import { settingsGroups, settingsTabId, type OwnerNavId } from './nav';
import { PageTabs } from './PageTabs';

/**
 * Slim tabs across the top of every settings page on a wide screen, one per page this person may
 * open: the venue pages, then team and money, then their own profile (Clarke, 30 Nov 2026: tabs
 * like Chowdeck's, not a side menu). Short names, so they fit one row.
 */
export function SettingsTabs() {
  const { t } = useTranslation();
  const path = usePathname();
  const goTo = useGoTo();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const items = settingsGroups(role).flatMap((entry) => entry.items);
  const activeId = settingsTabId(path);
  const open = items.find((item) => item.id === activeId) ?? items[0];
  if (!open) return null;
  return (
    <PageTabs<OwnerNavId>
      label={t('owner.settings')}
      value={open.id}
      onChange={(id) => {
        const item = items.find((entry) => entry.id === id);
        if (item) goTo(item.href);
      }}
      tabs={items.map((item) => ({ id: item.id, label: t(`ownerChrome.settingsTabs.${item.id}`) }))}
    />
  );
}
