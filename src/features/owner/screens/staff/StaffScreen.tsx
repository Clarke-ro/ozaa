import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Users } from 'lucide-react-native';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { CardGrid, ChipRow, EmptyCard, FigureRow, SearchBox, cardStyle } from '../../kit';
import { useOwnerLayout } from '../../chrome/layout';
import { StaffCard } from './StaffCard';
import { staffName } from './StaffAvatar';
import { StaffTable } from './StaffTable';
import { InviteSheet } from './InviteSheet';
import { ownerKeys } from '../../data/keys';
import { useNow } from '@/lib/useNow';

type Show = 'all' | 'onShift' | 'invited';
const ROLES = ['owner', 'manager', 'waiter', 'kitchen'] as const;

/**
 * Who can sign in to this venue and what each person can do. Wide screens (canvas "Owner
 * Settings"): one toolbar row (search, chips for everyone / on shift / invited with their counts,
 * Invite someone), a plain table, then what each role can open. Phones: three figures, the chips,
 * one card per person, and Invite by the title.
 */
export function StaffScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const now = useNow(60_000);
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const key = ownerKeys.staff(venueId);
  const staff = useQuery({
    queryKey: key,
    queryFn: () => api.ownerListStaff(venueId),
    enabled: Boolean(venueId),
  });
  const { wide, desktop } = useOwnerLayout();
  const [show, setShow] = useState<Show>('all');
  const [query, setQuery] = useState('');
  const [inviting, setInviting] = useState(false);
  const router = useRouter();

  const members = (staff.data?.items ?? []).filter((m) => m.status !== 'removed');
  const sorted = [...members].sort(
    (a, b) =>
      Number(b.onShift ?? false) - Number(a.onShift ?? false) ||
      Number(a.status === 'invited') - Number(b.status === 'invited') ||
      a.firstName.localeCompare(b.firstName),
  );

  const counts: Record<Show, number> = {
    all: members.length,
    onShift: members.filter((m) => m.onShift).length,
    invited: members.filter((m) => m.status === 'invited').length,
  };
  const needle = query.trim().toLowerCase();
  const shown = sorted
    .filter((m) =>
      show === 'all' ? true : show === 'onShift' ? m.onShift : m.status === 'invited',
    )
    .filter((m) => !needle || staffName(m).toLowerCase().includes(needle));
  const invite = (
    <Button label={t('ownerStaff.inviteSomeone')} size="md" onPress={() => setInviting(true)} />
  );
  const chips = (
    <ChipRow<Show>
      label={t('ownerFloor.filter.label')}
      value={show}
      onChange={setShow}
      items={(['all', 'onShift', 'invited'] as const).map((id) => ({
        id,
        label: t(`ownerStaff.show.${id}`),
        count: counts[id],
      }))}
    />
  );

  return (
    <OwnerPage
      title={t('owner.staff')}
      subtitle={t('ownerLead.staff')}
      // Wide screens have Invite in the toolbar row instead.
      action={wide ? undefined : invite}
    >
      <DeskWait
        loading={staff.isPending}
        error={staff.isError}
        onRetry={() => void staff.refetch()}
      >
        {members.length === 0 ? (
          <EmptyCard
            icon={Users}
            title={t('ownerStaff.empty')}
            description={t('ownerStaff.emptyBody')}
            actionLabel={t('ownerStaff.invite')}
            onAction={() => setInviting(true)}
          />
        ) : (
          <View style={styles.stack}>
            {wide ? (
              <View style={styles.people}>
                <View style={styles.toolbar}>
                  <SearchBox
                    value={query}
                    onChange={setQuery}
                    label={t('ownerStaff.search')}
                    fixed
                  />
                  <View style={styles.chips}>{chips}</View>
                  {invite}
                </View>
                {shown.length === 0 ? (
                  <Text style={{ color: theme.muted }}>{t('ownerStaff.noMatch')}</Text>
                ) : (
                  <StaffTable
                    members={shown}
                    now={now}
                    onOpen={(m) => router.push(`/owner/staff/${m.id}`)}
                  />
                )}
              </View>
            ) : (
              <>
                <FigureRow
                  wide={wide}
                  items={[
                    {
                      label: t('ownerStaff.onShiftNow'),
                      short: t('ownerShort.onShift'),
                      value: String(counts.onShift),
                    },
                    { label: t('ownerStaff.inTeam'), value: String(counts.all) },
                    {
                      label: t('ownerStaff.invitesWaiting'),
                      short: t('ownerShort.invites'),
                      value: String(counts.invited),
                    },
                  ]}
                />
                <View style={styles.people}>
                  {chips}
                  <View style={styles.list}>
                    {shown.map((m) => (
                      <StaffCard
                        key={m.id}
                        member={m}
                        now={now}
                        wide={wide}
                        onPress={() => router.push(`/owner/staff/${m.id}`)}
                      />
                    ))}
                  </View>
                </View>
              </>
            )}
            <View style={styles.people}>
              <Text variant="title" accessibilityRole="header">
                {t('ownerStaff.rolesTitle')}
              </Text>
              <CardGrid columns={desktop ? 4 : 2} gap={tokens.owner.controls.listGap}>
                {ROLES.map((role) => (
                  <View key={role} style={[cardStyle(theme), styles.role]}>
                    <Text style={styles.roleName}>{t(`ownerSettings.roles.${role}`)}</Text>
                    <Text style={[styles.roleText, { color: theme.muted }]}>
                      {t(`ownerStaff.can.${role}`)}
                    </Text>
                  </View>
                ))}
              </CardGrid>
            </View>
          </View>
        )}
      </DeskWait>

      {inviting ? <InviteSheet venueId={venueId} onClose={() => setInviting(false)} /> : null}
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  // Canvas: 56 px between the figures, the people and the roles; 20 px under each heading.
  stack: { gap: tokens.owner.controls.todayGap },
  people: { gap: tokens.owner.controls.headGap },
  list: { gap: tokens.owner.controls.listGap },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  chips: { flex: 1, minWidth: 0 },
  role: {
    flex: 1,
    gap: 4,
    paddingVertical: 18,
    paddingHorizontal: tokens.owner.controls.cardPadding,
  },
  roleName: { fontSize: 16, lineHeight: 22, fontFamily: fontFamily.strong },
  roleText: { fontSize: 14, lineHeight: 20 },
});
