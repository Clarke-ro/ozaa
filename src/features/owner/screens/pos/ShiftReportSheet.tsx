import { useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';
import { DeskWait } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import { ModalSheet, cardStyle } from '../../kit';
import { cashVariance, formatShiftReportText } from '../../pos/shiftSummaryText';

/**
 * End-of-shift cash drawer & payment reconciliation sheet (Z-report, Design 3 in wave4_ui_designs).
 * Shows expected cash in the drawer, lets the cashier type their counted cash for live variance
 * (balanced / short / over), lists every payment method and cashier breakdown, and shares/prints
 * a plain-text summary.
 */
export function ShiftReportSheet({
  venueId,
  venueName,
  onClose,
}: {
  venueId: string;
  venueName: string;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [counted, setCounted] = useState('');
  const [sharedNote, setSharedNote] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ownerKeys.shiftReport(venueId),
    queryFn: () => api.ownerGetShiftReport(venueId),
    enabled: Boolean(venueId),
    staleTime: 0,
  });

  const report = query.data;
  const variance = report ? cashVariance(report.expectedCashPesewas, counted) : null;
  const money = (amount: number) => (report ? formatMoney(pesewas(amount), report.currency) : '');

  const handleShare = async () => {
    if (!report) return;
    const summary = formatShiftReportText(report, venueName || t('owner.pos'), variance);
    setSharedNote(null);
    if (Platform.OS === 'web') {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(summary);
          setSharedNote(t('ownerShiftReport.copied'));
        }
      } catch {
        setSharedNote(t('ownerShiftReport.readyToPrint'));
      }
      return;
    }
    try {
      await Share.share({ message: summary, title: t('ownerShiftReport.title') });
    } catch {
      // User dismissed native share sheet.
    }
  };

  return (
    <ModalSheet visible title={t('ownerShiftReport.title')} onClose={onClose}>
      <DeskWait
        loading={query.isPending}
        error={query.isError}
        onRetry={() => void query.refetch()}
      >
        {report ? (
          <View style={styles.body}>
            {/* Hero card: Expected cash in drawer + live cash count check */}
            <View style={[cardStyle(theme), styles.heroCard]}>
              <Text variant="caption" style={{ color: theme.muted }}>
                {t('ownerShiftReport.expectedCash')}
              </Text>
              <Text variant="display-l" style={styles.heroAmount}>
                {money(report.expectedCashPesewas)}
              </Text>

              <View style={styles.countGroup}>
                <Text variant="caption" style={{ color: theme.muted }}>
                  {t('ownerShiftReport.countedCash')}
                </Text>
                <TextField
                  accessibilityLabel={t('ownerShiftReport.countedCash')}
                  value={counted}
                  onChangeText={setCounted}
                  placeholder="0.00"
                  placeholderTextColor={theme.meta}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  style={[
                    styles.countInput,
                    {
                      borderColor: theme.line,
                      backgroundColor: theme.white,
                      color: theme.text,
                    },
                  ]}
                />
                {variance ? (
                  <Text
                    variant="caption"
                    style={{
                      fontWeight: '700',
                      color:
                        variance.status === 'balanced'
                          ? theme.success
                          : variance.status === 'short'
                            ? theme.error
                            : theme.ink,
                    }}
                  >
                    {variance.status === 'balanced'
                      ? t('ownerShiftReport.balanced')
                      : variance.status === 'short'
                        ? t('ownerShiftReport.shortBy', {
                            amount: money(Math.abs(variance.diffPesewas)),
                          })
                        : t('ownerShiftReport.overBy', {
                            amount: money(variance.diffPesewas),
                          })}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* Payment method breakdown */}
            <View style={[cardStyle(theme), styles.sectionCard]}>
              <Text variant="body-strong">{t('ownerShiftReport.breakdown')}</Text>
              <Row label={t('ownerShiftReport.cash')} value={money(report.expectedCashPesewas)} />
              <Row label={t('ownerShiftReport.momo')} value={money(report.momoMerchantPesewas)} />
              <Row label={t('ownerShiftReport.card')} value={money(report.cardMachinePesewas)} />
              <Row
                label={t('ownerShiftReport.transfer')}
                value={money(report.bankTransferPesewas)}
              />
              <Row label={t('ownerShiftReport.online')} value={money(report.onlinePesewas)} />
              <View style={[styles.divider, { backgroundColor: theme.line }]} />
              <Row
                label={t('ownerShiftReport.totalCollected')}
                value={money(report.totalCollectedPesewas)}
                bold
              />
              {report.discountsPesewas > 0 ? (
                <Row
                  label={t('ownerShiftReport.discounts')}
                  value={money(report.discountsPesewas)}
                  muted
                />
              ) : null}
              {report.refundsPesewas > 0 ? (
                <Row
                  label={t('ownerShiftReport.refunds')}
                  value={money(report.refundsPesewas)}
                  muted
                />
              ) : null}
              {report.unpaidCount > 0 ? (
                <Row
                  label={t('ownerShiftReport.unpaid', { count: report.unpaidCount })}
                  value={money(report.unpaidPesewas)}
                  muted
                />
              ) : null}
              {report.cancelledCount > 0 ? (
                <Row
                  label={t('ownerShiftReport.cancelled')}
                  value={String(report.cancelledCount)}
                  muted
                />
              ) : null}
            </View>

            {/* Cashier breakdown */}
            <View style={[cardStyle(theme), styles.sectionCard]}>
              <Text variant="body-strong">{t('ownerShiftReport.byCashier')}</Text>
              {report.byCashier.length === 0 ? (
                <Text variant="caption" style={{ color: theme.muted }}>
                  {t('ownerShiftReport.noCashiers')}
                </Text>
              ) : (
                report.byCashier.map((cashier) => (
                  <View key={cashier.staffId} style={styles.cashierRow}>
                    <View style={styles.cashierLeft}>
                      <Text variant="body-strong">{cashier.firstName}</Text>
                      <Text variant="caption" style={{ color: theme.muted }}>
                        {t('ownerShiftReport.cashierMeta', {
                          role: cashier.role,
                          orders: cashier.orders,
                          cash: money(cashier.cashPesewas),
                        })}
                      </Text>
                    </View>
                    <Text variant="body-strong">{money(cashier.totalPesewas)}</Text>
                  </View>
                ))
              )}
            </View>

            {sharedNote ? (
              <Text variant="caption" style={{ color: theme.success, textAlign: 'center' }}>
                {sharedNote}
              </Text>
            ) : null}

            <Button label={t('ownerShiftReport.shareSummary')} onPress={() => void handleShare()} />
          </View>
        ) : null}
      </DeskWait>
    </ModalSheet>
  );
}

function Row({
  label,
  value,
  bold,
  muted,
}: {
  label: string;
  value: string;
  bold?: boolean;
  muted?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Text
        variant={bold ? 'body-strong' : 'body'}
        style={muted ? { color: theme.muted } : undefined}
      >
        {label}
      </Text>
      <Text
        variant={bold ? 'body-strong' : 'body'}
        style={muted ? { color: theme.muted } : undefined}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: tokens.space[4], paddingBottom: tokens.space[2] },
  heroCard: { padding: tokens.space[4], gap: tokens.space[2] },
  heroAmount: { fontWeight: '800' },
  countGroup: { gap: 6, marginTop: tokens.space[2] },
  countInput: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: tokens.radius.sm,
    paddingHorizontal: tokens.space[3],
    fontSize: 16,
  },
  sectionCard: { padding: tokens.space[4], gap: tokens.space[2] },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  divider: { height: 1, marginVertical: tokens.space[1] },
  cashierRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  cashierLeft: { flex: 1, minWidth: 0, gap: 2 },
});
