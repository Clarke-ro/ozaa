import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react-native';
import type { StaffMember } from '@/lib/api/types';
import { timeAgo } from '@/lib/time';
import { STATUS_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ToneTag, useRowCard } from '../../kit';

/**
 * One person on the team as one clean row (de-clustered): initials with a green dot when on shift,
 * name / role / masked phone stacked cleanly (never "Role · phone"), a crisp shift badge, and
 * today's orders, calls and pick-up time on the right. Tapping opens their details.
 */
export function StaffCard({
  member,
  now,
  wide,
  onPress,
}: {
  member: StaffMember;
  now: number;
  /** Room to keep the numbers on the same line as the name. */
  wide: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const card = useRowCard();
  const { t } = useTranslation();
  const tones = STATUS_TONES[theme.scheme];
  const name = [member.firstName, member.lastName].filter(Boolean).join(' ');
  const initials = [member.firstName, member.lastName]
    .filter(Boolean)
    .map((part) => part?.slice(0, 1).toUpperCase())
    .join('');
  const invited = member.status === 'invited';
  const seen = member.lastActiveAt
    ? t('ownerStaff.seen', { when: timeAgo(member.lastActiveAt, now, t) })
    : null;
  const today = member.today;
  const chevron = <ChevronRight size={20} color={theme.meta} />;

  const head = (
    <>
      <View style={[styles.avatar, { backgroundColor: theme.tint }]}>
        <Text style={[styles.initials, { color: theme.badgeInk, fontFamily: theme.fonts.strong }]}>
          {initials}
        </Text>
        {member.onShift ? (
          <View
            style={[
              styles.dot,
              { backgroundColor: tones.success.line, borderColor: theme.surface },
            ]}
          />
        ) : null}
      </View>
      <View style={styles.who}>
        <Text style={[styles.name, { fontFamily: theme.fonts.strong }]} numberOfLines={1}>
          {name}
        </Text>
        <Text style={[styles.role, { color: theme.muted }]} numberOfLines={1}>
          {t(`ownerSettings.roles.${member.role}`)}
        </Text>
        <Text style={[styles.phoneText, { color: theme.meta }]} numberOfLines={1}>
          {member.phoneMasked}
        </Text>
      </View>
    </>
  );

  const shift = invited ? (
    <ToneTag label={t('ownerStaff.pending')} tone="bill" />
  ) : member.onShift ? (
    <ToneTag label={t('ownerStaff.onShift')} tone="success" />
  ) : seen ? (
    <Text style={[styles.sub, { color: theme.meta }]}>{seen}</Text>
  ) : null;

  const figures =
    today && !invited ? (
      <View style={styles.stats}>
        <Stat label={t('ownerStaff.ordersShort')} value={String(today.ordersHandled)} />
        <Stat label={t('ownerStaff.callsShort')} value={String(today.callsAnswered)} />
        <Stat
          label={t('ownerStaff.pickupShort')}
          value={
            today.avgPickupMinutes == null
              ? '–'
              : t('ownerCalls.minutes', { count: today.avgPickupMinutes })
          }
        />
      </View>
    ) : null;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={[name, t(`ownerSettings.roles.${member.role}`), seen]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
      style={({ pressed }) => [
        card,
        wide ? styles.row : styles.phone,
        pressed && { backgroundColor: theme.wash },
      ]}
    >
      {wide ? (
        <>
          {head}
          {shift}
          {figures}
          {chevron}
        </>
      ) : (
        // Phones: who they are on the first line with the chevron, shift and figures under it.
        <>
          <View style={styles.line}>
            {head}
            {chevron}
          </View>
          {shift || figures ? (
            <View style={styles.line}>
              <View style={styles.grow}>{shift}</View>
              {figures}
            </View>
          ) : null}
        </>
      )}
    </PressableScale>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={[styles.num, { fontFamily: theme.fonts.strong }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: theme.meta }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 20,
    rowGap: tokens.space[3],
    minHeight: 84,
    paddingVertical: 14,
    paddingLeft: 18,
    paddingRight: tokens.space[4],
  },
  phone: {
    gap: tokens.space[3],
    paddingVertical: 14,
    paddingLeft: tokens.space[4],
    paddingRight: tokens.space[4],
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  grow: { flex: 1, minWidth: 0 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: tokens.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontSize: 15, lineHeight: 20 },
  dot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  who: { flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0, gap: 2 },
  name: { fontSize: 15, lineHeight: 20 },
  role: { fontSize: 13, lineHeight: 18 },
  phoneText: { fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
  sub: { fontSize: 13, lineHeight: 18 },
  stats: { flexDirection: 'row', gap: tokens.space[4] },
  stat: { minWidth: 64, alignItems: 'flex-end', gap: 2 },
  num: {
    fontSize: 16,
    lineHeight: 22,
    fontVariant: ['tabular-nums'],
  },
  statLabel: { fontSize: 12, lineHeight: 16 },
});
