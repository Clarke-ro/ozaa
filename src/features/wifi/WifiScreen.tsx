import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { SvgXml } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { qrSvg } from '@/lib/qrSvg';
import { guestHomeHref, useGuestSession } from '@/features/session';
import { useVenue, useWifi } from '@/features/venue';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { PageHeader } from '@/ui/PageHeader';
import { SafeScreen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { ErrorState, LoadingState } from '@/ui/states';
import { guestFont, useTheme } from '@/ui/theme';

export function WifiScreen({ slug }: { slug: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wifi = useWifi(slug);
  const venue = useVenue(slug);
  const tableCode = useGuestSession((state) => (state.slug === slug ? state.tableCode : null));
  const homeHref = guestHomeHref(slug, tableCode);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);

  if (wifi.isLoading) return <LoadingState />;
  if (wifi.isError || !wifi.data) {
    return (
      <ErrorState
        title={t('wifi.title')}
        subtitle={venue.data?.name}
        fallback={homeHref}
        onRetry={() => void wifi.refetch()}
      />
    );
  }

  const password = wifi.data.password ?? '';
  const openNetwork = wifi.data.security === 'nopass' || !password;
  const payload = openNetwork
    ? `WIFI:T:nopass;S:${wifi.data.ssid};;`
    : `WIFI:T:${wifi.data.security};S:${wifi.data.ssid};P:${password};;`;

  const copy = () => {
    void Clipboard.setStringAsync(password)
      .then((ok) => {
        if (ok) setCopied(true);
      })
      .catch(() => undefined);
  };

  return (
    <SafeScreen>
      <PageHeader title={t('wifi.title')} subtitle={venue.data?.name} fallback={homeHref} />
      <ScrollView contentContainerStyle={styles.body}>
        <Text variant="display-m">{t('wifi.heading')}</Text>
        <Text variant="body" style={{ color: theme.muted }}>
          {t('wifi.lead')}
        </Text>
        <View style={[styles.box, { borderColor: theme.line, backgroundColor: theme.surface }]}>
          <Text variant="caption" style={{ color: theme.meta }}>
            {t('wifi.network')}
          </Text>
          <Text variant="body-strong" selectable>
            {wifi.data.ssid}
          </Text>
          <Text variant="caption" style={{ color: theme.meta, marginTop: 12 }}>
            {t('wifi.password')}
          </Text>
          <Text variant="body-strong" selectable={!openNetwork}>
            {openNetwork ? t('wifi.openNetwork') : password}
          </Text>
        </View>
        <View
          style={[
            styles.box,
            { borderColor: theme.line, backgroundColor: theme.surface, alignItems: 'center' },
          ]}
        >
          <Text variant="body-strong">{t('wifi.qr')}</Text>
          <Text variant="caption" style={{ color: theme.muted, textAlign: 'center' }}>
            {t('wifi.qrLead')}
          </Text>
          <SvgXml xml={qrSvg(payload, 176)} width={176} height={176} />
        </View>
        <Text variant="caption" style={{ color: theme.meta }}>
          {t('wifi.private', { name: venue.data?.name ?? '' })}
        </Text>
      </ScrollView>
      {!openNetwork ? (
        <View style={[styles.footer, { borderTopColor: theme.line, backgroundColor: theme.bg }]}>
          {copied ? (
            <Text
              variant="caption"
              accessibilityLiveRegion="polite"
              style={[styles.copied, { color: theme.success }]}
            >
              {t('wifi.copied')}
            </Text>
          ) : null}
          <Button label={copied ? t('wifi.copied') : t('wifi.copyPassword')} onPress={copy} />
        </View>
      ) : null}
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, gap: 16, paddingBottom: 32 },
  box: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 4 },
  footer: {
    paddingHorizontal: 20,
    paddingTop: tokens.space[3],
    paddingBottom: tokens.space[4],
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: tokens.space[2],
  },
  copied: { textAlign: 'center', fontFamily: guestFont.strong },
});
