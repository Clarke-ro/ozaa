import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Clock, KeyRound } from 'lucide-react-native';
import type { MenuItem, VenuePublic } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { PHOTO_VEIL, QR_INK } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { PosPinPad } from './PosPinPad';

/**
 * Staff POS tablet welcome / lock screen (Clarke's tablet reference frame 2):
 * full-bleed overhead venue hero fading cleanly into the surface, venue wordmark top-left,
 * two-tone editorial greeting, featured signature dish showcase with prep-time & price pills,
 * one filled Cravins orange "Open register" CTA, and one-tap switch to the 4-digit PIN pad.
 */
export function PosWelcomeModal({
  visible,
  venueId,
  venue,
  featured,
  currency,
  cashierName,
  onOpenRegister,
}: {
  visible: boolean;
  venueId: string;
  venue: VenuePublic | undefined;
  featured: MenuItem | null;
  currency: string;
  cashierName: string;
  onOpenRegister: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [showPin, setShowPin] = useState(false);

  const heroUrl = venue?.banner?.url ?? featured?.photo?.url ?? null;
  const effectivePesewas = featured ? (featured.salePricePesewas ?? featured.pricePesewas) : null;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      // Hardware Back can step back from PIN entry to the lock screen, never bypass the lock.
      onRequestClose={() => {
        if (showPin) setShowPin(false);
      }}
    >
      <View style={[styles.root, { backgroundColor: theme.surface }]}>
        {showPin ? (
          <ScrollView contentContainerStyle={styles.pinWrap}>
            <PosPinPad
              venueId={venueId}
              cashierName={cashierName}
              onBack={() => setShowPin(false)}
              onDone={() => {
                setShowPin(false);
                onOpenRegister();
              }}
            />
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={styles.welcomeWrap} bounces={false}>
            <View style={[styles.hero, { backgroundColor: theme.wash }]}>
              {heroUrl ? (
                <Image
                  source={{ uri: heroUrl }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
              ) : null}
              <View style={[styles.wordmark, { backgroundColor: PHOTO_VEIL }]}>
                <Text variant="title" style={{ color: QR_INK }}>
                  {venue?.name ?? t('owner.pos')}
                </Text>
                <View style={[styles.accentDot, { backgroundColor: theme.fill }]} />
              </View>
              {/* Soft sheet edge where the hero meets the lower surface. */}
              <View style={[styles.heroFade, { backgroundColor: theme.surface }]} />
            </View>

            <View style={styles.body}>
              <View style={styles.headline}>
                <Text variant="display-m" style={[styles.center, { color: theme.muted }]}>
                  {t('ownerPos.welcomeSub')}
                </Text>
                <Text variant="display-l" accessibilityRole="header" style={styles.center}>
                  {venue?.name ?? t('owner.pos')}
                </Text>
              </View>

              {featured ? (
                <View style={styles.showcase}>
                  <View style={styles.showcaseRow}>
                    {featured.prepMinutes ? (
                      <View style={[styles.darkPill, { backgroundColor: theme.text }]}>
                        <Clock size={14} color={theme.white} strokeWidth={2} />
                        <Text variant="caption" style={{ color: theme.white }}>
                          {featured.prepMinutes}m
                        </Text>
                      </View>
                    ) : null}
                    <View
                      style={[
                        styles.plate,
                        { borderColor: theme.line, backgroundColor: theme.wash },
                      ]}
                    >
                      {featured.photo?.url ? (
                        <Image
                          source={{ uri: featured.photo.url }}
                          style={styles.plateImg}
                          contentFit="cover"
                        />
                      ) : null}
                    </View>
                    {effectivePesewas !== null ? (
                      <View style={[styles.darkPill, { backgroundColor: theme.text }]}>
                        <Text variant="caption" style={{ color: theme.white }}>
                          {formatMoney(pesewas(effectivePesewas), currency)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text variant="title" style={styles.center}>
                    {featured.name.en}
                  </Text>
                </View>
              ) : null}

              <View style={styles.actions}>
                <Button label={t('ownerPos.openRegister')} onPress={onOpenRegister} />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowPin(true)}
                  style={({ pressed }) => [
                    styles.pinBtn,
                    { borderColor: theme.line, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <KeyRound size={16} color={theme.text} strokeWidth={2} />
                  <Text variant="body">{t('ownerPos.switchCashier')}</Text>
                </Pressable>
                <Text variant="caption" style={[styles.center, { color: theme.muted }]}>
                  {t('ownerPos.signedInAs', { name: cashierName })}
                </Text>
              </View>
            </View>
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pinWrap: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: tokens.space[5],
  },
  welcomeWrap: { flexGrow: 1 },
  hero: { height: 280, width: '100%', position: 'relative', overflow: 'hidden' },
  wordmark: {
    position: 'absolute',
    top: tokens.space[5],
    left: tokens.space[5],
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[2],
    borderRadius: tokens.radius.sm,
  },
  accentDot: { width: 7, height: 7, borderRadius: 4, marginTop: 4 },
  heroFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -1,
    height: 28,
    borderTopLeftRadius: tokens.radius.xl,
    borderTopRightRadius: tokens.radius.xl,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: tokens.space[6],
    paddingTop: tokens.space[4],
    paddingBottom: tokens.space[8],
    gap: tokens.space[6],
  },
  headline: { alignItems: 'center', gap: tokens.space[1] },
  showcase: { alignItems: 'center', gap: tokens.space[3] },
  showcaseRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[4] },
  plate: {
    width: 148,
    height: 148,
    borderRadius: 74,
    borderWidth: 1,
    overflow: 'hidden',
  },
  plateImg: { width: '100%', height: '100%' },
  darkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: tokens.space[3],
    paddingVertical: 6,
    borderRadius: tokens.radius.full,
  },
  actions: { width: '100%', maxWidth: 320, gap: tokens.space[3] },
  pinBtn: {
    minHeight: 48,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[2],
  },
  center: { textAlign: 'center' },
});
