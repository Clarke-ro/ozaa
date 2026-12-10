import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { ImageOff, Minus, Plus } from 'lucide-react-native';
import { VENUE_SWATCHES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { canPickImages, pickLocalImageDataUrl } from './data/uploadImage';
import { HOURS_PRESETS, ORDER_CHANNELS, type OnboardingDraft } from './onboardingDraft';

type Props = {
  taskId: 'branding' | 'ops';
  subStep: number;
  draft: OnboardingDraft;
  onPatch: (patch: Partial<OnboardingDraft>) => void;
};

/**
 * Unclustered multi-step modal bodies for Checklist 2 (Logo, cover photo & colour: 3 sub-steps)
 * and Checklist 4 (Business operations: 3 sub-steps).
 */
export function OnboardingSetupSteps({ taskId, subStep, draft, onPatch }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [picking, setPicking] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  const pickPhoto = async (kind: 'logo' | 'banner') => {
    setUploadErr(null);
    setPicking(true);
    const result = await pickLocalImageDataUrl(kind);
    setPicking(false);
    if (result.ok) {
      if (kind === 'logo') onPatch({ logoDataUrl: result.dataUrl });
      else onPatch({ coverDataUrl: result.dataUrl });
    } else if (result.reason !== 'cancelled') {
      setUploadErr(t(`ownerKit.upload.${result.reason}`));
    }
  };

  if (taskId === 'branding' && subStep === 0) {
    return (
      <View style={styles.stack}>
        <View style={[styles.mediaCard, { borderColor: theme.line }]}>
          <View style={[styles.logoBox, { backgroundColor: theme.wash }]}>
            {draft.logoDataUrl ? (
              <Image
                source={{ uri: draft.logoDataUrl }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
            ) : (
              <ImageOff size={22} color={theme.meta} />
            )}
          </View>
          <View style={styles.mediaCopy}>
            <Text style={[styles.mediaTitle, { fontFamily: theme.fonts.strong }]}>
              {draft.logoDataUrl ? t('ownerOnboarding.logoReady') : t('ownerOnboarding.logoEmpty')}
            </Text>
            <Text variant="caption" style={{ color: theme.meta }}>
              {t('ownerOnboarding.logoHint')}
            </Text>
          </View>
          {canPickImages ? (
            <Button
              label={draft.logoDataUrl ? t('ownerOnboarding.change') : t('ownerOnboarding.upload')}
              tone="secondary"
              size="md"
              loading={picking}
              onPress={() => void pickPhoto('logo')}
            />
          ) : null}
        </View>
        {draft.logoDataUrl ? (
          <Button
            label={t('ownerOnboarding.remove')}
            tone="ghost"
            size="md"
            onPress={() => onPatch({ logoDataUrl: null })}
          />
        ) : null}
        {uploadErr ? (
          <Text variant="caption" style={{ color: theme.error }}>
            {uploadErr}
          </Text>
        ) : null}
      </View>
    );
  }

  if (taskId === 'branding' && subStep === 1) {
    return (
      <View style={styles.stack}>
        <View style={[styles.coverCard, { borderColor: theme.line }]}>
          <View style={[styles.coverPreview, { backgroundColor: theme.wash }]}>
            {draft.coverDataUrl ? (
              <Image
                source={{ uri: draft.coverDataUrl }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
            ) : (
              <View style={styles.coverEmpty}>
                <ImageOff size={22} color={theme.meta} />
                <Text variant="caption" style={{ color: theme.meta }}>
                  {t('ownerOnboarding.coverEmpty')}
                </Text>
              </View>
            )}
          </View>
          <View style={[styles.coverBar, { backgroundColor: theme.surface }]}>
            <Text variant="caption" style={{ color: theme.meta }}>
              {t('ownerOnboarding.coverHint')}
            </Text>
            {canPickImages ? (
              <View style={styles.coverBtns}>
                {draft.coverDataUrl ? (
                  <Button
                    label={t('ownerOnboarding.remove')}
                    tone="ghost"
                    size="md"
                    onPress={() => onPatch({ coverDataUrl: null })}
                  />
                ) : null}
                <Button
                  label={
                    draft.coverDataUrl ? t('ownerOnboarding.change') : t('ownerOnboarding.upload')
                  }
                  tone="secondary"
                  size="md"
                  loading={picking}
                  onPress={() => void pickPhoto('banner')}
                />
              </View>
            ) : null}
          </View>
        </View>
        {uploadErr ? (
          <Text variant="caption" style={{ color: theme.error }}>
            {uploadErr}
          </Text>
        ) : null}
      </View>
    );
  }

  if (taskId === 'branding' && subStep === 2) {
    return (
      <View style={styles.swatches}>
        {VENUE_SWATCHES.map((swatch) => {
          const on = draft.accent.toLowerCase() === swatch.hex.toLowerCase();
          return (
            <Pressable
              key={swatch.id}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={t(`ownerBranding.swatch.${swatch.id}`)}
              onPress={() => onPatch({ accent: swatch.hex })}
              style={[styles.swatchRing, { borderColor: on ? theme.text : 'transparent' }]}
            >
              <View style={[styles.swatchDot, { backgroundColor: swatch.hex }]} />
            </Pressable>
          );
        })}
      </View>
    );
  }

  if (taskId === 'ops' && subStep === 0) {
    return (
      <View style={styles.chipGrid}>
        {HOURS_PRESETS.map((preset) => (
          <View key={preset} style={styles.half}>
            <Chip
              label={t(`ownerOnboarding.hours.${preset}`)}
              variant="filter"
              size="md"
              selected={draft.hoursPreset === preset}
              accessibilityRole="radio"
              aria-checked={draft.hoursPreset === preset}
              onPress={() => onPatch({ hoursPreset: preset })}
              style={styles.fullChip}
            />
          </View>
        ))}
      </View>
    );
  }

  if (taskId === 'ops' && subStep === 1) {
    return (
      <View style={styles.chipGrid}>
        {ORDER_CHANNELS.map((ch) => {
          const on = draft.orderChannels.includes(ch);
          return (
            <View key={ch} style={styles.half}>
              <Chip
                label={t(`ownerOnboarding.channels.${ch}`)}
                variant="filter"
                size="md"
                selected={on}
                accessibilityRole="checkbox"
                aria-checked={on}
                onPress={() =>
                  onPatch({
                    orderChannels: on
                      ? draft.orderChannels.filter((x) => x !== ch)
                      : [...draft.orderChannels, ch],
                  })
                }
                style={styles.fullChip}
              />
            </View>
          );
        })}
      </View>
    );
  }

  // ops, subStep === 2: Starter QR tables stepper
  return (
    <View style={[styles.stepperCard, { borderColor: theme.line }]}>
      <View style={styles.mediaCopy}>
        <Text style={[styles.mediaTitle, { fontFamily: theme.fonts.strong }]}>
          {t('ownerOnboarding.tablesLabel')}
        </Text>
        <Text variant="caption" style={{ color: theme.meta }}>
          {t('ownerOnboarding.tablesHint')}
        </Text>
      </View>
      <View style={styles.stepperControls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ownerKit.less')}
          onPress={() => onPatch({ starterTables: Math.max(0, draft.starterTables - 1) })}
          style={[styles.stepBtn, { backgroundColor: theme.wash, borderColor: theme.line }]}
        >
          <Minus size={16} color={theme.text} strokeWidth={2.2} />
        </Pressable>
        <Text style={[styles.stepNum, { fontFamily: theme.fonts.strong }]}>
          {draft.starterTables}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ownerKit.more')}
          onPress={() => onPatch({ starterTables: Math.min(40, draft.starterTables + 1) })}
          style={[styles.stepBtn, { backgroundColor: theme.wash, borderColor: theme.line }]}
        >
          <Plus size={16} color={theme.text} strokeWidth={2.2} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[3] },
  mediaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    padding: tokens.space[3],
    borderRadius: tokens.radius.md,
    borderWidth: 1,
  },
  logoBox: {
    width: 64,
    height: 64,
    borderRadius: tokens.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  mediaCopy: { flex: 1, minWidth: 0, gap: 2 },
  mediaTitle: { fontSize: 14, lineHeight: 20 },
  coverCard: { borderRadius: tokens.radius.md, borderWidth: 1, overflow: 'hidden' },
  coverPreview: { height: 144, alignItems: 'center', justifyContent: 'center' },
  coverEmpty: { alignItems: 'center', gap: 6 },
  coverBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[2],
  },
  coverBtns: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[3], paddingVertical: 4 },
  swatchRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchDot: { width: 34, height: 34, borderRadius: 17 },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  half: { width: '48%', flexGrow: 1 },
  fullChip: { width: '100%' },
  stepperCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[3],
    padding: tokens.space[4],
    borderRadius: tokens.radius.md,
    borderWidth: 1,
  },
  stepperControls: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  stepBtn: {
    width: 38,
    height: 38,
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: { minWidth: 28, textAlign: 'center', fontSize: 16, fontVariant: ['tabular-nums'] },
});
