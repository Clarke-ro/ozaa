import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { ApiError } from '@/lib/api/errors';
import type { LoyaltyAutomationsPatch, LoyaltyPlaybook } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { DEFAULT_CURRENCY, formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Card } from '@/ui/Card';
import { FilterChips } from '@/ui/FilterChips';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { DeskWait } from '../../../chrome/OwnerPage';
import { useOwnerLayout } from '../../../chrome/layout';
import { ownerKeys } from '../../../data/keys';
import { ToneTag, toast } from '../../../kit';
import { GuardrailsSection } from './GuardrailsSection';
import { OutreachQueue } from './OutreachQueue';
import { PlaybooksList } from './PlaybooksList';

type Section = 'queue' | 'playbooks' | 'guardrails';

/** Query + mutations shared between LoyaltyScreen's header CTA and AutomationsTab. */
export function useLoyaltyAutomations(venueId: string) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const key = ownerKeys.loyaltyAutomations(venueId);

  const query = useQuery({
    queryKey: key,
    queryFn: () => api.ownerGetLoyaltyAutomations(venueId),
    enabled: Boolean(venueId),
  });

  const scan = useMutation({
    mutationFn: () => api.ownerScanLoyaltyAutomations(venueId),
    onSuccess: (res) => {
      qc.setQueryData(key, res.view);
      toast.success(
        res.createdCount === 0
          ? t('ownerLoyaltyAutomations.scanNone')
          : t('ownerLoyaltyAutomations.scanAdded', { count: res.createdCount }),
      );
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.title : t('errors.generic')),
  });

  const update = useMutation({
    mutationFn: (patch: LoyaltyAutomationsPatch) =>
      api.ownerUpdateLoyaltyAutomations(venueId, patch),
    onSuccess: (view) => {
      qc.setQueryData(key, view);
      toast.success(t('ownerLoyaltyAutomations.saved'));
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.title : t('errors.generic')),
  });

  const decide = useMutation({
    mutationFn: ({ actionId, decision }: { actionId: string; decision: 'approve' | 'dismiss' }) =>
      api.ownerDecideLoyaltyAction(venueId, actionId, { decision }),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: key });
      toast.success(
        vars.decision === 'approve'
          ? t('ownerLoyaltyAutomations.approved')
          : t('ownerLoyaltyAutomations.dismissed'),
      );
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.title : t('errors.generic')),
  });

  return { query, scan, update, decide };
}

/**
 * Clean single-column Agentic Loyalty workspace:
 * 1. Three quiet analytics metric cards (Needs review, Guests returned + revenue, Monthly cap).
 * 2. Unified FilterChips switching between Review queue, Playbooks, and Guardrails & log.
 */
export function AutomationsTab({
  currency = DEFAULT_CURRENCY,
  hook,
}: {
  currency?: string;
  hook: ReturnType<typeof useLoyaltyAutomations>;
}) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { wide } = useOwnerLayout();
  const [section, setSection] = useState<Section>('queue');
  const { query, update, decide } = hook;
  const view = query.data;

  const savePlaybooks = (playbooks: LoyaltyPlaybook[]) => update.mutate({ playbooks });
  const saveSettings = (settings: NonNullable<LoyaltyAutomationsPatch['settings']>) =>
    update.mutate({ settings });

  return (
    <DeskWait loading={query.isPending} error={query.isError} onRetry={() => void query.refetch()}>
      {view ? (
        <View style={styles.wrap}>
          <View style={[styles.statsGrid, wide && styles.statsRow]}>
            <Card pad="lg" style={styles.statCard}>
              <Text variant="caption" style={{ color: theme.muted }}>
                {t('ownerLoyaltyAutomations.stats.needsReview')}
              </Text>
              <Text variant="display-m" style={[styles.statNum, { color: theme.text }]}>
                {view.stats.pendingCount.toLocaleString(i18n.language)}
              </Text>
            </Card>

            <Card pad="lg" style={styles.statCard}>
              <Text variant="caption" style={{ color: theme.muted }}>
                {t('ownerLoyaltyAutomations.stats.returned')}
              </Text>
              <View style={styles.returnedRow}>
                <Text variant="display-m" style={[styles.statNum, { color: theme.text }]}>
                  {view.stats.returnedGuests30d.toLocaleString(i18n.language)}
                </Text>
                <ToneTag
                  label={formatMoney(pesewas(view.stats.attributedRevenuePesewas), currency)}
                  tone="success"
                />
              </View>
            </Card>

            <Card pad="lg" style={[styles.statCard, styles.capCard]}>
              <View style={styles.capTop}>
                <Text variant="caption" style={{ color: theme.muted }}>
                  {t('ownerLoyaltyAutomations.stats.monthlyCap')}
                </Text>
                <Text
                  variant="caption"
                  style={[styles.capVal, { color: theme.text, fontFamily: theme.fonts.strong }]}
                >
                  {formatMoney(pesewas(view.stats.spentThisMonthPesewas), currency)} /{' '}
                  {formatMoney(pesewas(view.stats.monthlyBudgetPesewas), currency)}
                </Text>
              </View>
              <View style={[styles.track, { backgroundColor: theme.wash }]}>
                <View
                  style={[
                    styles.bar,
                    {
                      backgroundColor: theme.fill,
                      width: `${Math.min(
                        100,
                        view.stats.monthlyBudgetPesewas > 0
                          ? Math.round(
                              (view.stats.spentThisMonthPesewas / view.stats.monthlyBudgetPesewas) *
                                100,
                            )
                          : 0,
                      )}%`,
                    },
                  ]}
                />
              </View>
            </Card>
          </View>

          <FilterChips<Section>
            label={t('ownerLoyalty.tabs.automations')}
            value={section}
            onChange={setSection}
            items={[
              {
                id: 'queue',
                label: t('ownerLoyaltyAutomations.sections.queue'),
                count: view.queue.length,
              },
              {
                id: 'playbooks',
                label: t('ownerLoyaltyAutomations.sections.playbooks'),
                count: view.playbooks.length,
              },
              {
                id: 'guardrails',
                label: t('ownerLoyaltyAutomations.sections.guardrails'),
              },
            ]}
          />

          {section === 'queue' ? (
            <OutreachQueue
              items={view.queue}
              busyId={decide.isPending ? (decide.variables?.actionId ?? null) : null}
              currency={currency}
              onDecide={(actionId, decision) => decide.mutate({ actionId, decision })}
            />
          ) : null}

          {section === 'playbooks' ? (
            <PlaybooksList
              playbooks={view.playbooks}
              saving={update.isPending}
              onSavePlaybooks={savePlaybooks}
            />
          ) : null}

          {section === 'guardrails' ? (
            <GuardrailsSection
              settings={view.settings}
              recentLog={view.recentLog}
              currency={currency}
              saving={update.isPending}
              onUpdateSettings={saveSettings}
            />
          ) : null}
        </View>
      ) : null}
    </DeskWait>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[5] },
  statsGrid: { gap: tokens.space[4] },
  statsRow: { flexDirection: 'row' },
  statCard: { flex: 1, gap: tokens.space[1] },
  statNum: { fontVariant: ['tabular-nums'] },
  returnedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    flexWrap: 'wrap',
  },
  capCard: { justifyContent: 'space-between', gap: tokens.space[3] },
  capTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  capVal: { fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 999, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 999 },
});
