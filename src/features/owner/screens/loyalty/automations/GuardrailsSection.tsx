import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Banknote, Clock } from 'lucide-react-native';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import type {
  LoyaltyApprovalMode,
  LoyaltyAutomationAction,
  LoyaltyAutomationSettings,
  LoyaltyAutomationsPatch,
} from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { Field, ListCard, ModalSheet, Segmented, StatusPill, ToneTag } from '../../../kit';

type Props = {
  settings: LoyaltyAutomationSettings;
  recentLog: readonly LoyaltyAutomationAction[];
  currency: string;
  saving: boolean;
  onUpdateSettings: (patch: NonNullable<LoyaltyAutomationsPatch['settings']>) => void;
};

function fmtHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

/**
 * Guardrails panel (sending mode + Act 843 safety rows with hairline rules) and Recent activity
 * ListCard. Matches Clarke's approved clean single-column layout.
 */
export function GuardrailsSection({
  settings,
  recentLog,
  currency,
  saving,
  onUpdateSettings,
}: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [editOpen, setEditOpen] = useState(false);
  const [capCedis, setCapCedis] = useState(String(Math.round(settings.monthlyBudgetPesewas / 100)));
  const [cooldownDays, setCooldownDays] = useState(String(settings.cooldownDays));

  const openLimits = () => {
    setCapCedis(String(Math.round(settings.monthlyBudgetPesewas / 100)));
    setCooldownDays(String(settings.cooldownDays));
    setEditOpen(true);
  };

  const saveLimits = () => {
    const monthlyBudgetPesewas = Math.max(0, Math.round((Number(capCedis) || 0) * 100));
    const days = Math.min(
      90,
      Math.max(1, Math.round(Number(cooldownDays) || settings.cooldownDays)),
    );
    onUpdateSettings({ monthlyBudgetPesewas, cooldownDays: days });
    setEditOpen(false);
  };

  const rows: { label: string; value: string }[] = [
    {
      label: t('ownerLoyaltyAutomations.guardrails.privacy'),
      value: t('ownerLoyaltyAutomations.guardrails.privacyValue'),
    },
    {
      label: t('ownerLoyaltyAutomations.guardrails.monthlyCap'),
      value: formatMoney(pesewas(settings.monthlyBudgetPesewas), currency),
    },
    {
      label: t('ownerLoyaltyAutomations.guardrails.cooldown'),
      value: t('ownerLoyaltyAutomations.guardrails.cooldownValue', { days: settings.cooldownDays }),
    },
    {
      label: t('ownerLoyaltyAutomations.guardrails.quietHours'),
      value: t('ownerLoyaltyAutomations.guardrails.quietHoursValue', {
        start: fmtHour(settings.quietStartHour),
        end: fmtHour(settings.quietEndHour),
      }),
    },
  ];

  return (
    <View style={styles.wrap}>
      <Card pad="lg" style={styles.panel}>
        <View style={styles.modeHeader}>
          <View style={styles.modeCopy}>
            <Text variant="title" style={{ color: theme.text }}>
              {t('ownerLoyaltyAutomations.guardrails.sendingMode')}
            </Text>
            <Text variant="caption" style={{ color: theme.meta }}>
              {t('ownerLoyaltyAutomations.guardrails.sendingModeHint')}
            </Text>
          </View>
          <View style={styles.segmentedWrap}>
            <Segmented<LoyaltyApprovalMode>
              label={t('ownerLoyaltyAutomations.guardrails.sendingMode')}
              value={settings.approvalMode}
              onChange={(approvalMode) => onUpdateSettings({ approvalMode })}
              options={[
                { id: 'ask_first', label: t('ownerLoyaltyAutomations.guardrails.askFirst') },
                { id: 'auto', label: t('ownerLoyaltyAutomations.guardrails.autoSend') },
              ]}
            />
          </View>
        </View>

        <View style={[styles.rulesList, { borderTopColor: theme.line }]}>
          {rows.map((row) => (
            <View key={row.label} style={styles.ruleRow}>
              <Text variant="body" style={[styles.ruleLabel, { color: theme.meta }]}>
                {row.label}
              </Text>
              <View style={[styles.ruleLine, { backgroundColor: theme.line }]} />
              <Text
                variant="body"
                style={[styles.ruleValue, { color: theme.text, fontFamily: theme.fonts.strong }]}
              >
                {row.value}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.limitAction}>
          <Button
            label={t('ownerLoyaltyAutomations.guardrails.editLimits')}
            tone="secondary"
            size="md"
            onPress={openLimits}
          />
        </View>
      </Card>

      <View style={styles.logSection}>
        <Text variant="title" style={{ color: theme.text }}>
          {t('ownerLoyaltyAutomations.guardrails.recentActivity')}
        </Text>
        {recentLog.length === 0 ? (
          <Card pad="md">
            <Text variant="caption" style={{ color: theme.meta }}>
              {t('ownerLoyaltyAutomations.guardrails.noActivity')}
            </Text>
          </Card>
        ) : (
          <ListCard>
            {recentLog.map((item) => (
              <View key={item.id} style={styles.logRow}>
                <View style={styles.logMain}>
                  <Text variant="body-strong" style={{ color: theme.text }}>
                    {item.memberName}
                  </Text>
                  <Text variant="caption" style={{ color: theme.meta }}>
                    {t(`ownerLoyaltyAutomations.playbooks.${item.playbook}`)}
                  </Text>
                </View>
                <View style={styles.logRight}>
                  <Text
                    variant="caption"
                    style={{ color: theme.meta, fontFamily: theme.fonts.strong }}
                  >
                    {formatMoney(pesewas(item.estimatedCostPesewas), currency)}
                  </Text>
                  {item.status === 'sent' ? (
                    <ToneTag
                      label={t(`ownerLoyaltyAutomations.guardrails.status.${item.status}`)}
                      tone="success"
                    />
                  ) : (
                    <StatusPill
                      label={t(`ownerLoyaltyAutomations.guardrails.status.${item.status}`)}
                      tone="neutral"
                      boxed
                    />
                  )}
                </View>
              </View>
            ))}
          </ListCard>
        )}
      </View>

      <ModalSheet
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        maxWidth={420}
        title={t('ownerLoyaltyAutomations.guardrails.editTitle')}
        footer={
          <View style={styles.modalFooter}>
            <Button
              label={t('common.cancel')}
              tone="secondary"
              size="md"
              onPress={() => setEditOpen(false)}
            />
            <Button
              label={t('common.save')}
              tone="primary"
              size="md"
              loading={saving}
              disabled={saving}
              onPress={saveLimits}
            />
          </View>
        }
      >
        <Field
          icon={Banknote}
          label={t('ownerLoyaltyAutomations.guardrails.capField')}
          value={capCedis}
          onChangeText={(v) => setCapCedis(v.replace(/[^\d.]/g, ''))}
          keyboardType="decimal-pad"
        />
        <Field
          icon={Clock}
          label={t('ownerLoyaltyAutomations.guardrails.cooldownField')}
          value={cooldownDays}
          onChangeText={(v) => setCooldownDays(v.replace(/[^\d]/g, ''))}
          keyboardType="number-pad"
        />
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[5] },
  panel: { gap: tokens.space[4] },
  modeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[3],
    flexWrap: 'wrap',
  },
  modeCopy: { flex: 1, minWidth: 200, gap: 2 },
  segmentedWrap: { minWidth: 220 },
  rulesList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: tokens.space[4],
    gap: tokens.space[3],
  },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  ruleLabel: { fontSize: 13.5 },
  ruleLine: { flex: 1, height: StyleSheet.hairlineWidth },
  ruleValue: { fontSize: 13.5, fontVariant: ['tabular-nums'] },
  limitAction: { alignItems: 'flex-start' },
  logSection: { gap: tokens.space[3] },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[3],
    paddingHorizontal: tokens.space[4],
    paddingVertical: tokens.space[3],
  },
  logMain: { flex: 1, gap: 2 },
  logRight: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  modalFooter: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
});
