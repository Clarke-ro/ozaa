import { Bell } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import type { LoyaltyAutomationAction } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { CardGrid, EmptyCard, StatusPill, ToneTag } from '../../../kit';
import { useOwnerLayout } from '../../../chrome/layout';

type Props = {
  items: readonly LoyaltyAutomationAction[];
  busyId: string | null;
  currency: string;
  onDecide: (actionId: string, decision: 'approve' | 'dismiss') => void;
};

/**
 * Spacious 2-column (1-column on phone) grid of pending outreach cards.
 * Uses sharp 6 px badges with zero checkmarks and a quiet wash box for the message preview.
 */
export function OutreachQueue({ items, busyId, currency, onDecide }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { desktop } = useOwnerLayout();

  if (items.length === 0) {
    return (
      <EmptyCard
        icon={Bell}
        title={t('ownerLoyaltyAutomations.queue.emptyTitle')}
        description={t('ownerLoyaltyAutomations.queue.emptyBody')}
      />
    );
  }

  return (
    <CardGrid columns={desktop ? 2 : 1}>
      {items.map((item) => {
        const busy = busyId === item.id;
        const urgent = item.playbook === 'low_rating_recovery';
        return (
          <Card key={item.id} pad="md" style={styles.card}>
            <View style={styles.topRow}>
              {urgent ? (
                <ToneTag
                  label={t(`ownerLoyaltyAutomations.playbooks.short.${item.playbook}`)}
                  tone="alert"
                />
              ) : (
                <StatusPill
                  label={t(`ownerLoyaltyAutomations.playbooks.short.${item.playbook}`)}
                  tone="neutral"
                  boxed
                />
              )}
              <View style={styles.rightTags}>
                <ToneTag
                  label={t(`ownerLoyaltyAutomations.channels.${item.channel}`)}
                  tone="info"
                />
                <ToneTag label={item.rewardLabel} tone="success" />
              </View>
            </View>

            <View style={styles.guestBlock}>
              <Text variant="title" style={{ color: theme.text }}>
                {item.memberName}
              </Text>
              <Text variant="caption" style={{ color: theme.muted }}>
                {item.reason}
              </Text>
            </View>

            <View style={[styles.previewBox, { backgroundColor: theme.wash }]}>
              <Text variant="body" style={[styles.previewText, { color: theme.text }]}>
                “{item.message}”
              </Text>
            </View>

            <View style={[styles.footer, { borderTopColor: theme.line }]}>
              <Text variant="caption" style={{ color: theme.meta, fontFamily: theme.fonts.strong }}>
                {t('ownerLoyaltyAutomations.queue.estCost', {
                  amount: formatMoney(pesewas(item.estimatedCostPesewas), currency),
                })}
              </Text>
              <View style={styles.actions}>
                <Button
                  label={t('ownerLoyaltyAutomations.queue.skip')}
                  tone="secondary"
                  size="md"
                  disabled={busy}
                  onPress={() => onDecide(item.id, 'dismiss')}
                />
                <Button
                  label={t('ownerLoyaltyAutomations.queue.approve')}
                  tone="tinted"
                  tint="order"
                  size="md"
                  loading={busy}
                  disabled={busy}
                  onPress={() => onDecide(item.id, 'approve')}
                />
              </View>
            </View>
          </Card>
        );
      })}
    </CardGrid>
  );
}

const styles = StyleSheet.create({
  card: { gap: tokens.space[3], justifyContent: 'space-between' },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
    flexWrap: 'wrap',
  },
  rightTags: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  guestBlock: { gap: 2 },
  previewBox: {
    borderRadius: tokens.radius.sm,
    paddingHorizontal: tokens.space[3],
    paddingVertical: 10,
  },
  previewText: { fontSize: 13.5, lineHeight: 20 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
    paddingTop: tokens.space[3],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
});
