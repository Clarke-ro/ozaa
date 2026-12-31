import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ImageOff } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { useTheme } from '@/ui/theme';
import { canPickImages, pickAndUploadImage, type MediaKind } from '../data/uploadImage';

/** Photo preview with Choose / Replace / Remove. Uploads straight away; the form saves the media id. */
export function PhotoField({
  venueId,
  url,
  onChange,
  kind = 'dish_photo',
  label,
  allowCamera = kind === 'dish_photo',
}: {
  venueId: string;
  url: string | null;
  onChange: (mediaId: string | null, url: string | null) => void;
  kind?: MediaKind;
  label?: string;
  allowCamera?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = async (cameraOnly = false) => {
    setError(null);
    setBusy(true);
    const result = await pickAndUploadImage(venueId, kind, { cameraOnly });
    setBusy(false);
    if (result.ok) onChange(result.mediaId, result.previewUrl);
    else if (result.reason !== 'cancelled') setError(t(`ownerKit.upload.${result.reason}`));
  };

  return (
    <View style={styles.wrap}>
      {/* The section title above names it (design/brand.md section 8); `label` is the alt text. */}
      <View style={styles.row}>
        <View
          style={[
            styles.preview,
            {
              backgroundColor: theme.wash,
              borderColor: theme.line,
              borderStyle: url ? 'solid' : 'dashed',
            },
          ]}
        >
          {url ? (
            <VenueImage url={url} alt={label ?? 'Photo'} style={StyleSheet.absoluteFill} />
          ) : (
            <ImageOff size={24} color={theme.meta} />
          )}
        </View>
        <View style={styles.actions}>
          {canPickImages ? (
            <>
              <Button
                label={
                  busy
                    ? t('ownerKit.upload.uploading')
                    : url
                      ? t('ownerKit.upload.replace')
                      : t('ownerKit.upload.choose')
                }
                tone="secondary"
                size="md"
                loading={busy}
                onPress={() => void choose(false)}
              />
              {allowCamera ? (
                <Button
                  label={t('ownerMenu.import.takePhoto')}
                  tone="secondary"
                  size="md"
                  disabled={busy}
                  onPress={() => void choose(true)}
                />
              ) : null}
              {url ? (
                <Button
                  label={t('ownerKit.upload.remove')}
                  tone="ghost"
                  size="md"
                  onPress={() => onChange(null, null)}
                />
              ) : null}
            </>
          ) : (
            <Text variant="caption" style={{ color: theme.muted }}>
              {t('ownerKit.upload.unsupported')}
            </Text>
          )}
        </View>
      </View>
      {error ? (
        <Text variant="caption" accessibilityLiveRegion="polite" style={{ color: theme.error }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[2] },
  row: { flexDirection: 'row', gap: tokens.space[3], alignItems: 'center' },
  preview: {
    width: 96,
    height: 96,
    borderRadius: 2,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A row, so each button keeps its own width instead of stretching across the card.
  actions: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: tokens.space[2],
  },
});
