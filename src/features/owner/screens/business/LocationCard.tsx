import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MapPin, Pencil } from 'lucide-react-native';
import type { Location } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { fontFamily, useTheme } from '@/ui/theme';
import { StatusPill, useRowCard } from '../../kit';
import { useOwnerLayout } from '../../chrome/layout';

/** Canvas location row: logo, name, address, tables and staff, then In use or Switch, and Edit. */
export function LocationCard({
  location,
  active,
  today,
  onSwitch,
  onEdit,
}: {
  location: Location;
  active: boolean;
  /** "Open today 11:00 to 22:00" for the location in use; other locations' hours aren't loaded. */
  today?: string;
  onSwitch: () => void;
  onEdit: () => void;
}) {
  const theme = useTheme();
  const card = useRowCard();
  const { t } = useTranslation();
  // Phones: a 70 px logo, the switch button and Edit leave no room for the name, so the logo
  // shrinks and In use / Switch sits under the address instead.
  const { wide } = useOwnerLayout();
  const address = [location.address1, location.city].filter(Boolean).join(', ');
  const initials = location.name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
  const counts = [
    location.tableCount !== undefined
      ? t('ownerBusiness.tables', { count: location.tableCount })
      : null,
    location.staffCount !== undefined
      ? t('ownerBusiness.staff', { count: location.staffCount })
      : null,
  ].filter((x): x is string => Boolean(x));
  const state = active ? (
    <StatusPill label={t('ownerBusiness.active')} tone="success" boxed icon={false} />
  ) : (
    <Button
      label={t('ownerBusiness.use')}
      tone="secondary"
      onPress={onSwitch}
      style={styles.short}
    />
  );
  return (
    <View style={[card, styles.row, !wide && styles.rowPhone]}>
      <View
        style={[
          styles.logo,
          !wide && styles.logoPhone,
          { backgroundColor: theme.wash, borderColor: theme.line },
        ]}
      >
        {location.logo ? (
          <VenueImage
            url={location.logo.url}
            alt=""
            style={[StyleSheet.absoluteFill, { borderRadius: wide ? 35 : 24 }]}
          />
        ) : (
          <Text style={[styles.initials, { color: theme.muted }]}>{initials}</Text>
        )}
      </View>
      <View style={styles.flex}>
        <Text variant="body-strong" numberOfLines={1}>
          {location.name}
        </Text>
        {address ? (
          <View style={styles.place}>
            <MapPin size={13} color={theme.muted} />
            <Text variant="caption" numberOfLines={1} style={[styles.flex, { color: theme.muted }]}>
              {address}
            </Text>
          </View>
        ) : null}
        {today ? (
          <Text variant="caption" numberOfLines={1} style={{ color: theme.meta }}>
            {today}
          </Text>
        ) : null}
        {counts.length > 0 ? (
          <View style={styles.counts}>
            {counts.map((item) => (
              <Text key={item} variant="caption" style={{ color: theme.meta }}>
                {item}
              </Text>
            ))}
          </View>
        ) : null}
        {wide ? null : <View style={styles.below}>{state}</View>}
      </View>
      {wide ? state : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('ownerBusiness.editA11y', { name: location.name })}
        onPress={onEdit}
        style={({ pressed }) => [
          styles.edit,
          { borderColor: theme.line, backgroundColor: pressed ? theme.wash : theme.surface },
        ]}
      >
        <Pencil size={16} color={theme.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: tokens.space[5],
    paddingVertical: tokens.space[5],
    gap: tokens.space[5],
  },
  // Canvas: a 70 px round logo, or the initials on a soft square.
  logo: {
    width: 70,
    height: 70,
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontSize: 18, fontFamily: fontFamily.strong },
  rowPhone: { alignItems: 'flex-start', padding: tokens.space[4], gap: tokens.space[3] },
  logoPhone: { width: 48, height: 48, borderRadius: 14 },
  below: { flexDirection: 'row', marginTop: tokens.space[2] },
  flex: { flex: 1, minWidth: 0, gap: 3 },
  place: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  counts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[3] },
  short: { minHeight: 48 },
  edit: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
