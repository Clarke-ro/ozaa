import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Banknote, Clock, Gift } from 'lucide-react-native';
import type { LoyaltyOutreachChannel, LoyaltyPlaybook } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { Field, ModalSheet, Segmented } from '../../../kit';

type Props = {
  playbook: LoyaltyPlaybook | null;
  saving: boolean;
  onClose: () => void;
  onSave: (updated: LoyaltyPlaybook) => void;
};

/**
 * Clean pop-up modal to tune one playbook's trigger window, reward text, estimated cost,
 * and channel without cluttering the Playbooks list rows.
 */
export function EditPlaybookModal({ playbook, saving, onClose, onSave }: Props) {
  if (!playbook) return null;
  return (
    <EditPlaybookForm
      key={playbook.kind}
      playbook={playbook}
      saving={saving}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function EditPlaybookForm({
  playbook,
  saving,
  onClose,
  onSave,
}: {
  playbook: LoyaltyPlaybook;
  saving: boolean;
  onClose: () => void;
  onSave: (updated: LoyaltyPlaybook) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [triggerDays, setTriggerDays] = useState(String(playbook.triggerDays));
  const [rewardLabel, setRewardLabel] = useState(playbook.rewardLabel);
  const [costCedis, setCostCedis] = useState(
    String(Math.round((playbook.rewardPesewas ?? 0) / 100)),
  );
  const [channel, setChannel] = useState<LoyaltyOutreachChannel>(playbook.channel);

  const submit = () => {
    const parsedDays = Math.min(
      180,
      Math.max(1, Math.round(Number(triggerDays) || playbook.triggerDays)),
    );
    const parsedCost = Math.max(0, Math.round((Number(costCedis) || 0) * 100));
    const label = rewardLabel.trim() || playbook.rewardLabel;
    onSave({
      ...playbook,
      triggerDays: parsedDays,
      rewardLabel: label,
      rewardPesewas: parsedCost,
      channel,
      requiresApproval: playbook.kind === 'low_rating_recovery' ? true : playbook.requiresApproval,
    });
  };

  return (
    <ModalSheet
      visible
      onClose={onClose}
      maxWidth={440}
      title={t(`ownerLoyaltyAutomations.playbooks.${playbook.kind}`)}
      footer={
        <View style={styles.footer}>
          <Button label={t('common.cancel')} tone="secondary" size="md" onPress={onClose} />
          <Button
            label={t('common.save')}
            tone="primary"
            size="md"
            loading={saving}
            disabled={saving}
            onPress={submit}
          />
        </View>
      }
    >
      <Field
        icon={Clock}
        label={t(`ownerLoyaltyAutomations.playbooks.triggerField.${playbook.kind}`)}
        value={triggerDays}
        onChangeText={(v) => setTriggerDays(v.replace(/[^\d]/g, ''))}
        keyboardType="number-pad"
      />
      <Field
        icon={Gift}
        label={t('ownerLoyaltyAutomations.playbooks.rewardField')}
        value={rewardLabel}
        onChangeText={setRewardLabel}
        maxLength={60}
      />
      <Field
        icon={Banknote}
        label={t('ownerLoyaltyAutomations.playbooks.costField')}
        value={costCedis}
        onChangeText={(v) => setCostCedis(v.replace(/[^\d.]/g, ''))}
        keyboardType="decimal-pad"
      />
      <View style={styles.fieldGroup}>
        <Text variant="caption" style={{ color: theme.muted, fontFamily: theme.fonts.strong }}>
          {t('ownerLoyaltyAutomations.playbooks.channelField')}
        </Text>
        <Segmented<LoyaltyOutreachChannel>
          label={t('ownerLoyaltyAutomations.playbooks.channelField')}
          value={channel}
          onChange={setChannel}
          options={[
            { id: 'sms', label: t('ownerLoyaltyAutomations.channels.sms') },
            { id: 'whatsapp', label: t('ownerLoyaltyAutomations.channels.whatsapp') },
          ]}
        />
      </View>
      {playbook.kind === 'low_rating_recovery' ? (
        <Text variant="caption" style={{ color: theme.meta }}>
          {t('ownerLoyaltyAutomations.playbooks.recoveryLocked')}
        </Text>
      ) : null}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  fieldGroup: { gap: tokens.space[2] },
  footer: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', gap: tokens.space[2] },
});
