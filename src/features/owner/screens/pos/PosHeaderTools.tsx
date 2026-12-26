import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ClipboardList, Lock } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { SearchBox } from '../../kit';
import { OpenOrdersButton } from './OpenOrdersButton';

/**
 * Header tools for Register: SearchBox, Open orders badge, Shift report, and Cashier lock.
 * - Desktop (>= 1200 px): sits inline beside "Register" in PageHeader with full button labels.
 * - Tablet (840–1199 px): sits in one full-width row below "Register" so the heading never clips.
 * - Phone (< 840 px): stacks SearchBox full-width above the action buttons so Search never crushes.
 */
export function PosHeaderTools({
  venueId,
  query,
  cashierName,
  wide,
  desktop,
  onQuery,
  onOpenShift,
  onLock,
}: {
  venueId: string;
  query: string;
  cashierName: string;
  wide: boolean;
  desktop: boolean;
  onQuery: (next: string) => void;
  onOpenShift: () => void;
  onLock: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();

  const actions = (
    <>
      <OpenOrdersButton venueId={venueId} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('ownerShiftReport.button')}
        onPress={onOpenShift}
        style={({ pressed }) => [
          desktop ? styles.headerBtn : styles.headerIconBtn,
          { borderColor: theme.line, backgroundColor: pressed ? theme.wash : theme.surface },
        ]}
      >
        <ClipboardList size={16} color={theme.text} strokeWidth={2} />
        {desktop ? (
          <Text variant="caption" style={{ fontFamily: theme.fonts.strong }}>
            {t('ownerShiftReport.button')}
          </Text>
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('ownerPos.lockRegister')}
        onPress={onLock}
        style={({ pressed }) => [
          desktop ? styles.headerBtn : styles.headerIconBtn,
          { borderColor: theme.line, backgroundColor: pressed ? theme.wash : theme.surface },
        ]}
      >
        <Lock size={16} color={theme.text} strokeWidth={2} />
        {desktop ? (
          <Text variant="caption" style={{ fontFamily: theme.fonts.strong }}>
            {cashierName}
          </Text>
        ) : null}
      </Pressable>
    </>
  );

  if (!wide) {
    return (
      <View style={styles.phoneWrap}>
        <View style={styles.phoneSearchRow}>
          <SearchBox value={query} onChange={onQuery} label={t('ownerPos.search')} />
        </View>
        <View style={styles.phoneActionRow}>{actions}</View>
      </View>
    );
  }

  return (
    <View style={desktop ? styles.desktopRow : styles.tabletRow}>
      <SearchBox value={query} onChange={onQuery} label={t('ownerPos.search')} fixed={desktop} />
      {actions}
    </View>
  );
}

const styles = StyleSheet.create({
  desktopRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  tabletRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  phoneWrap: { flex: 1, width: '100%', gap: tokens.space[2] },
  phoneSearchRow: { flexDirection: 'row', width: '100%' },
  phoneActionRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  headerBtn: {
    minHeight: 40,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
