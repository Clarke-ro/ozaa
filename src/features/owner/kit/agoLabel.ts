import type { TFunction } from 'i18next';

/** Compact relative timestamp ("Just now", "4 min ago", "2 h ago", "3 d ago"). */
export function agoLabel(t: TFunction, iso: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return t('ownerLog.justNow');
  if (minutes < 60) return t('ownerLog.minutesAgo', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('ownerLog.hoursAgo', { count: hours });
  return t('ownerLog.daysAgo', { count: Math.floor(hours / 24) });
}
