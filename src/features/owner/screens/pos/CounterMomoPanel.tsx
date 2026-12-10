import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Payment } from '@/lib/api/types';
import type { MomoProvider } from '@/lib/phone';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';
import { useFocusRing } from '@/ui/useFocusRing';
import { Segmented } from '../../kit';

/**
 * Clean v2 MoMo Prompt form inside ChargeSheet:
 * plain segmented MTN | Telecel | AT selector (no carrier logos), spacious +233 phone input,
 * and live approval / Telecel OTP fallback state once the prompt is sent.
 */
export function CounterMomoPanel({
  provider,
  phoneText,
  payment,
  sending,
  onProvider,
  onPhone,
}: {
  provider: MomoProvider;
  phoneText: string;
  payment: Payment | null;
  sending: boolean;
  onProvider: (next: MomoProvider) => void;
  onPhone: (next: string) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const focus = useFocusRing();
  const waiting =
    payment !== null &&
    (payment.status === 'pending' ||
      payment.status === 'pay_offline' ||
      payment.status === 'open_url');
  const failed = payment?.status === 'failed' || payment?.status === 'abandoned';

  return (
    <View style={styles.wrap}>
      <Segmented<MomoProvider>
        label={t('ownerPos.momoNetwork')}
        equal
        value={provider}
        onChange={onProvider}
        options={[
          { id: 'mtn', label: 'MTN' },
          { id: 'vod', label: 'Telecel' },
          { id: 'atl', label: 'AT' },
        ]}
      />

      <View style={styles.fieldGroup}>
        <Text variant="caption" style={{ color: theme.muted }}>
          {t('ownerPos.customerPhone')}
        </Text>
        <View
          style={[
            styles.phoneBox,
            { borderColor: theme.line, backgroundColor: theme.white },
            focus.ring,
          ]}
        >
          <Text variant="body-strong" style={{ color: theme.muted }}>
            +233
          </Text>
          <TextField
            inBox
            {...focus.focusProps}
            accessibilityLabel={t('ownerPos.customerPhone')}
            value={phoneText}
            onChangeText={onPhone}
            placeholder="024 555 1234"
            placeholderTextColor={theme.meta}
            keyboardType="phone-pad"
            inputMode="tel"
            editable={!waiting && !sending}
            style={[styles.phoneInput, { color: theme.text }]}
          />
        </View>
      </View>

      {waiting ? (
        <View style={[styles.statusCard, { backgroundColor: theme.wash }]}>
          <View style={styles.statusRow}>
            <ActivityIndicator size="small" color={theme.ink} />
            <Text variant="body-strong">{t('ownerPos.momoWaiting')}</Text>
          </View>
          <Text variant="caption" style={{ color: theme.muted }}>
            {payment.displayText ?? t('ownerPos.momoWaitingDefault')}
          </Text>
          {payment.authorizationUrl ? (
            <Button
              tone="secondary"
              label={t('ownerPos.momoOpenOtp')}
              onPress={() => void Linking.openURL(payment.authorizationUrl!)}
            />
          ) : null}
        </View>
      ) : null}

      {failed ? (
        <Text variant="caption" style={{ color: theme.error }}>
          {payment.failureReason ?? t('ownerPos.momoFailed')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[3] },
  fieldGroup: { gap: 6 },
  phoneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    paddingHorizontal: tokens.space[3],
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    gap: tokens.space[2],
  },
  phoneInput: {
    flex: 1,
    height: '100%',
    minHeight: 44,
    fontSize: 16,
  },
  statusCard: {
    padding: tokens.space[4],
    borderRadius: tokens.owner.controls.radius,
    gap: tokens.space[2],
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
  },
});
