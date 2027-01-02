import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type { FeePassing } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { DEFAULT_CURRENCY, formatMoney } from '@/lib/money';
import { passedFee } from '@/lib/paystackFee';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { DeskWait } from '../../../chrome/OwnerPage';
import { ownerKeys } from '../../../data/keys';
import { Chips, Section, SectionBody, SwitchRow } from '../../../kit';
import { usePayments } from '../usePayments';
import type { PageProps } from './IntegrationPage';

// The shares offered. 100% means the venue still receives the whole bill (paystackFee.ts).
const SHARES = [25, 50, 75, 100] as const;
// The example bill under the choices: 100 in the venue's currency.
const EXAMPLE_BILL = 10_000;

/**
 * How much of Paystack's fee guests pay on Mobile Money in the app (BUILD.md section 4). The
 * switch toggles fee passing inline; picking a share turns it on and returns to Integrations.
 */
export function FeesPage({ venueId, done }: PageProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const pay = usePayments(venueId);
  const venue = useQuery({
    queryKey: ownerKeys.venue(venueId),
    queryFn: () => api.ownerGetVenue(venueId),
    enabled: Boolean(venueId),
  });
  const currency = venue.data?.currency ?? DEFAULT_CURRENCY;
  const fees: FeePassing = pay.settings.data?.feePassing ?? { enabled: false, percent: 100 };
  const example = formatMoney(pesewas(passedFee(EXAMPLE_BILL, fees.percent)), currency);
  return (
    <DeskWait
      loading={pay.settings.isPending}
      error={pay.settings.isError}
      onRetry={() => void pay.settings.refetch()}
    >
      <Section title={t('ownerPay.feesTitle')}>
        <SwitchRow
          label={t('ownerPay.feesTitle')}
          hint={t('ownerPay.feesSub')}
          value={fees.enabled}
          onChange={(enabled) => pay.setFees.mutate({ ...fees, enabled })}
        />
      </Section>
      <Section title={t('ownerPay.feesShare')}>
        <SectionBody>
          <Chips
            single
            label={t('ownerPay.feesShare')}
            options={SHARES.map((share) => ({ id: String(share), label: `${share}%` }))}
            selected={fees.enabled ? [String(fees.percent)] : []}
            onChange={(ids) => {
              const percent = Number(ids[0]);
              if (percent) pay.setFees.mutate({ enabled: true, percent }, { onSuccess: done });
            }}
          />
          {fees.enabled ? (
            <Text variant="caption" style={{ color: theme.meta }}>
              {t('ownerPay.feesExample', {
                bill: formatMoney(pesewas(EXAMPLE_BILL), currency),
                fee: example,
              })}
            </Text>
          ) : null}
        </SectionBody>
      </Section>
    </DeskWait>
  );
}
