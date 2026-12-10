import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { LoyaltyPlaybook } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { Toggle } from '@/ui/Toggle';
import { useTheme } from '@/ui/theme';
import { ListCard, ToneTag } from '../../../kit';
import { EditPlaybookModal } from './EditPlaybookModal';

type Props = {
  playbooks: readonly LoyaltyPlaybook[];
  saving: boolean;
  onSavePlaybooks: (next: LoyaltyPlaybook[]) => void;
};

/**
 * Single clean ListCard of the 4 retention playbooks with hairline dividers, channel badge,
 * quick Edit pop-up, and on/off Toggle.
 */
export function PlaybooksList({ playbooks, saving, onSavePlaybooks }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [editing, setEditing] = useState<LoyaltyPlaybook | null>(null);

  const togglePlaybook = (kind: LoyaltyPlaybook['kind'], enabled: boolean) => {
    onSavePlaybooks(playbooks.map((p) => (p.kind === kind ? { ...p, enabled } : p)));
  };

  const saveEdited = (updated: LoyaltyPlaybook) => {
    onSavePlaybooks(playbooks.map((p) => (p.kind === updated.kind ? updated : p)));
    setEditing(null);
  };

  return (
    <>
      <ListCard>
        {playbooks.map((pb) => (
          <View key={pb.kind} style={styles.row}>
            <View style={styles.info}>
              <View style={styles.titleRow}>
                <Text variant="body-strong" style={{ color: theme.text }}>
                  {t(`ownerLoyaltyAutomations.playbooks.${pb.kind}`)}
                </Text>
                <ToneTag label={t(`ownerLoyaltyAutomations.channels.${pb.channel}`)} tone="info" />
                <ToneTag label={pb.rewardLabel} tone="success" />
              </View>
              <Text variant="caption" style={{ color: theme.muted }}>
                {t(`ownerLoyaltyAutomations.playbooks.trigger.${pb.kind}`, {
                  days: pb.triggerDays,
                })}
              </Text>
            </View>

            <View style={styles.controls}>
              <Button
                label={t('ownerLoyaltyAutomations.playbooks.edit')}
                tone="secondary"
                size="md"
                onPress={() => setEditing(pb)}
              />
              <Toggle
                value={pb.enabled}
                onChange={(next) => togglePlaybook(pb.kind, next)}
                label={t(`ownerLoyaltyAutomations.playbooks.${pb.kind}`)}
              />
            </View>
          </View>
        ))}
      </ListCard>

      <EditPlaybookModal
        playbook={editing}
        saving={saving}
        onClose={() => setEditing(null)}
        onSave={saveEdited}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[3],
    paddingHorizontal: tokens.space[4],
    paddingVertical: tokens.space[4],
    flexWrap: 'wrap',
  },
  info: { flex: 1, minWidth: 200, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2], flexWrap: 'wrap' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
});
