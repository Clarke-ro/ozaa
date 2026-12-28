import { StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ActivityLogEntry } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { canOpen } from '../../chrome/nav';
import { agoLabel, cardStyle, ToneTag } from '../../kit';
import { activityHref, clockTime } from './activityModel';
import { CATEGORY_ICON } from './categoryMeta';

/** Detail panel for one Restaurant Log Book entry (desktop side panel or mobile sheet body). */
export function ActivityDetail({
  item,
  now,
  currency,
  inSheet,
  onNavigate,
}: {
  item: ActivityLogEntry;
  now: number;
  currency: string;
  inSheet?: boolean;
  onNavigate?: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const Icon = CATEGORY_ICON[item.category];
  const href = activityHref(item);
  const canFollow = Boolean(href && canOpen(role, href));
  const targetType = item.target?.type ?? null;
  const openLabel = targetType
    ? t(`ownerLog.open.${targetType}`, { defaultValue: t('ownerLog.openDefault') })
    : t('ownerLog.openDefault');

  const actorName = item.actor.name ?? t('ownerLog.systemActor');
  const metaRows: { label: string; value: string }[] = [
    {
      label: t('ownerLog.detail.actor'),
      value: item.actor.role
        ? `${actorName} (${t(`ownerStaff.roles.${item.actor.role}`, { defaultValue: item.actor.role })})`
        : actorName,
    },
    {
      label: t('ownerLog.detail.time'),
      value: `${clockTime(item.occurredAt)} · ${agoLabel(t, item.occurredAt, now)}`,
    },
  ];
  if (item.tableCode) {
    metaRows.push({
      label: t('ownerLog.detail.table'),
      value: t('ownerLog.tableShort', { code: item.tableCode }),
    });
  }
  if (item.orderNumber !== null && item.orderNumber !== undefined) {
    metaRows.push({
      label: t('ownerLog.detail.order'),
      value: `#${item.orderNumber}`,
    });
  }
  if (item.amountPesewas !== null && item.amountPesewas !== undefined) {
    metaRows.push({
      label: t('ownerLog.detail.amount'),
      value: formatMoney(pesewas(item.amountPesewas), currency),
    });
  }

  return (
    <View style={[styles.card, !inSheet && cardStyle(theme)]}>
      <View style={styles.head}>
        <View style={[styles.iconWrap, { backgroundColor: theme.wash }]}>
          <Icon size={18} color={theme.text} strokeWidth={2} />
        </View>
        <ToneTag label={t(`ownerLog.categories.${item.category}`)} tone="info" />
      </View>

      <View style={styles.titleBlock}>
        <Text
          variant="title"
          style={[styles.title, { color: theme.text, fontFamily: theme.fonts.strong }]}
        >
          {item.title}
        </Text>
        {item.detail ? (
          <Text variant="body" style={{ color: theme.muted }}>
            {item.detail}
          </Text>
        ) : null}
      </View>

      <View style={[styles.metaBox, { borderColor: theme.line }]}>
        {metaRows.map((row, idx) => (
          <View
            key={row.label}
            style={[
              styles.metaRow,
              idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.line },
            ]}
          >
            <Text style={[styles.metaLabel, { color: theme.muted }]}>{row.label}</Text>
            <Text
              style={[styles.metaValue, { color: theme.text, fontFamily: theme.fonts.strong }]}
              numberOfLines={1}
            >
              {row.value}
            </Text>
          </View>
        ))}
      </View>

      {canFollow && href ? (
        <Button
          label={openLabel}
          tone="secondary"
          onPress={() => {
            onNavigate?.();
            router.push(href as Href);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: tokens.space[5],
    gap: tokens.space[4],
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: tokens.owner.controls.radius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    gap: tokens.space[2],
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
  },
  metaBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.owner.controls.radius,
    overflow: 'hidden',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[3],
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[2] + 2,
  },
  metaLabel: {
    fontSize: 13,
    lineHeight: 18,
  },
  metaValue: {
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
    textAlign: 'right',
  },
});
