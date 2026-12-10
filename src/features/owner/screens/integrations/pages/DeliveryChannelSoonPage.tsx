import { useTranslation } from 'react-i18next';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { InfoRow, Section, SectionBody } from '../../../kit';
import type { PageProps } from './IntegrationPage';

type DeliveryChannelId = 'glovo' | 'boltFood' | 'uberEats';

/**
 * Dedicated settings page for each upcoming delivery platform (Glovo, Bolt Food, Uber Eats).
 * Built from the same settings cards as ChowdeckPage so every delivery app lives on its own page.
 */
function DeliveryChannelSoon({ channel }: { channel: DeliveryChannelId }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const name = t(`ownerPay.${channel}`);
  return (
    <>
      <Section>
        <InfoRow label={t('ownerChannels.status')} value={t('ownerPay.soon')} />
        <InfoRow label={t('ownerPay.deliverySyncLabel')} value={t('ownerPay.deliverySyncValue')} />
        <InfoRow
          label={t('ownerPay.deliveryInboxLabel')}
          value={t('ownerPay.deliveryInboxValue')}
        />
      </Section>
      <Section title={t('ownerPay.deliveryReadyTitle', { name })}>
        <SectionBody>
          <Text variant="body" style={{ color: theme.muted }}>
            {t('ownerPay.deliveryReadyBody', { name })}
          </Text>
        </SectionBody>
      </Section>
    </>
  );
}

export function GlovoPage(_props: PageProps) {
  return <DeliveryChannelSoon channel="glovo" />;
}

export function BoltFoodPage(_props: PageProps) {
  return <DeliveryChannelSoon channel="boltFood" />;
}

export function UberEatsPage(_props: PageProps) {
  return <DeliveryChannelSoon channel="uberEats" />;
}
