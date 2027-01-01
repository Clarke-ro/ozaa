import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { TextField } from '@/ui/TextField';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { toMessageKey } from '@/lib/api/errors';
import { guestHomeHref, useGuestSession } from '@/features/session';
import { useOffers, useVenue } from '@/features/venue';
import { Button } from '@/ui/Button';
import { PageHeader } from '@/ui/PageHeader';
import { SafeScreen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { ErrorState, LoadingState } from '@/ui/states';
import { useTheme } from '@/ui/theme';

export function SimpleScreen({
  slug,
  kind,
}: {
  slug: string;
  kind: 'offers' | 'about' | 'feedback' | 'reserve' | 'events';
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const venue = useVenue(slug);
  const offers = useOffers(slug);
  const tableCode = useGuestSession((state) => (state.slug === slug ? state.tableCode : null));
  const homeHref = guestHomeHref(slug, tableCode);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const title = t(`services.${kind}.title`);
  if (venue.isLoading || (kind === 'offers' && offers.isLoading)) return <LoadingState />;
  if (!venue.data) {
    return <ErrorState title={title} fallback={homeHref} onRetry={() => void venue.refetch()} />;
  }
  const offerItems = offers.data?.items ?? [];
  return (
    <SafeScreen>
      <PageHeader title={title} subtitle={venue.data.name} fallback={homeHref} />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {kind === 'offers' ? (
          offers.isError ? (
            <ErrorState onRetry={() => void offers.refetch()} />
          ) : offerItems.length === 0 ? (
            <Text variant="body" style={{ color: theme.muted }}>
              {t('simple.noOffers')}
            </Text>
          ) : (
            offerItems.map((offer) => (
              <View
                key={offer.id}
                style={[styles.card, { borderColor: theme.line, backgroundColor: theme.surface }]}
              >
                <Text variant="body-strong">{offer.title.en}</Text>
                <Text variant="caption" style={{ color: theme.muted }}>
                  {offer.detail?.en}
                </Text>
              </View>
            ))
          )
        ) : null}
        {kind === 'about' ? (
          <>
            <Text variant="display-m">{venue.data.name}</Text>
            <Text variant="body">{venue.data.description.en}</Text>
            <Text variant="body">{venue.data.location.label}</Text>
          </>
        ) : null}
        {kind === 'reserve' || kind === 'events' ? (
          <>
            <Text variant="display-m">{title}</Text>
            <Text variant="body">{t('simple.coming')}</Text>
          </>
        ) : null}
        {kind === 'feedback' ? (
          <>
            <Text variant="display-m">{t('simple.feedback')}</Text>
            <Text variant="body" style={{ color: theme.muted }}>
              {t('simple.feedbackLead')}
            </Text>
            <TextField
              accessibilityLabel={t('simple.feedback')}
              value={message}
              onChangeText={setMessage}
              multiline
              style={[
                styles.input,
                { borderColor: theme.line, color: theme.text, backgroundColor: theme.surface },
              ]}
            />
            {sendError ? (
              <Text variant="caption" accessibilityRole="alert" style={{ color: theme.error }}>
                {sendError}
              </Text>
            ) : null}
            {sent ? (
              <Text>{t('simple.sent')}</Text>
            ) : (
              <Button
                label={t('simple.send')}
                loading={sending}
                disabled={!message.trim()}
                onPress={() => {
                  const trimmed = message.trim();
                  if (!trimmed || sending) return;
                  setSending(true);
                  setSendError(null);
                  void api
                    .sendFeedback({ message: trimmed })
                    .then(() => setSent(true))
                    .catch((err) => setSendError(t(toMessageKey(err))))
                    .finally(() => setSending(false));
                }}
              />
            )}
          </>
        ) : null}
      </ScrollView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, gap: 12, paddingBottom: 40 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 4 },
  input: { borderWidth: 1, borderRadius: 12, minHeight: 96, padding: 12, textAlignVertical: 'top' },
});
