import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { StaffMember } from '@/lib/api/types';
import { timeAgo } from '@/lib/time';
import { STATUS_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { PlainTable } from '../../kit';
import { StaffAvatar, staffName } from './StaffAvatar';

/**
 * The team as a plain table on wide screens (canvas "Owner Settings"): name with initials and the
 * masked phone, role, on shift or last seen, then today's orders, calls and pick-up time. Tap a
 * name to open the person. Phones keep one card per person.
 */
export function StaffTable({
  members,
  now,
  onOpen,
}: {
  members: StaffMember[];
  now: number;
  onOpen: (member: StaffMember) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const tones = STATUS_TONES[theme.scheme];
  const muted = { color: theme.muted };
  const role = (member: StaffMember) => t(`ownerSettings.roles.${member.role}`);
  // Invited people have no figures yet.
  const figure = (
    member: StaffMember,
    value: (today: NonNullable<StaffMember['today']>) => string,
  ) => (member.today && member.status !== 'invited' ? value(member.today) : '–');

  return (
    <PlainTable
      rows={members}
      rowKey={(member) => member.id}
      columns={[
        {
          id: 'name',
          label: t('ownerMenu.table.name'),
          flex: 3,
          cell: (member) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${staffName(member)}, ${role(member)}`}
              onPress={() => onOpen(member)}
              style={({ pressed }) => [styles.name, pressed && { opacity: 0.6 }]}
            >
              <StaffAvatar member={member} size={36} />
              <View style={styles.who}>
                <Text numberOfLines={1} style={styles.strong}>
                  {staffName(member)}
                </Text>
                <Text numberOfLines={1} style={[styles.small, muted]}>
                  {member.phoneMasked}
                </Text>
              </View>
            </Pressable>
          ),
        },
        {
          id: 'role',
          label: t('ownerStaff.role'),
          flex: 1.2,
          cell: (member) => <Text style={[styles.text, muted]}>{role(member)}</Text>,
        },
        {
          id: 'status',
          label: t('ownerStaff.status'),
          flex: 1.6,
          cell: (member) =>
            member.status === 'invited' ? (
              <Text style={[styles.strong, { color: tones.bill.line }]}>
                {t('ownerStaff.pending')}
              </Text>
            ) : member.onShift ? (
              <Text style={[styles.strong, { color: tones.success.line }]}>
                {t('ownerStaff.onShift')}
              </Text>
            ) : (
              <Text style={[styles.text, muted]}>
                {member.lastActiveAt
                  ? t('ownerStaff.seen', { when: timeAgo(member.lastActiveAt, now, t) })
                  : '–'}
              </Text>
            ),
        },
        {
          id: 'orders',
          label: t('ownerStaff.orders'),
          width: 120,
          align: 'right',
          cell: (member) => (
            <Text style={styles.number}>{figure(member, (d) => String(d.ordersHandled))}</Text>
          ),
        },
        {
          id: 'calls',
          label: t('ownerStaff.calls'),
          width: 110,
          align: 'right',
          cell: (member) => (
            <Text style={styles.number}>{figure(member, (d) => String(d.callsAnswered))}</Text>
          ),
        },
        {
          id: 'pickup',
          label: t('ownerStaff.pickup'),
          width: 110,
          align: 'right',
          cell: (member) => (
            <Text style={styles.number}>
              {figure(member, (d) =>
                d.avgPickupMinutes == null
                  ? '–'
                  : t('ownerCalls.minutes', { count: d.avgPickupMinutes }),
              )}
            </Text>
          ),
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  name: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3], minHeight: 44 },
  who: { flexShrink: 1, minWidth: 0 },
  strong: { fontSize: 14, lineHeight: 20, fontFamily: fontFamily.strong },
  small: { fontSize: 13, lineHeight: 18 },
  text: { fontSize: 14, lineHeight: 20 },
  number: { fontSize: 14, lineHeight: 20, fontVariant: ['tabular-nums'] },
});
