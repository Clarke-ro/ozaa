import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Camera from 'lucide-react-native/icons/camera';
import FileText from 'lucide-react-native/icons/file-text';
import FileUp from 'lucide-react-native/icons/file-up';
import Images from 'lucide-react-native/icons/images';
import LayoutTemplate from 'lucide-react-native/icons/layout-template';
import type { MenuImportCreateRequest } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { fontFamily, useTheme } from '@/ui/theme';
import { canPickImages, pickAndUploadImage, pickAndUploadImages } from '../../../data/uploadImage';
import { Segmented } from '../../../kit';
import { guessDishNameFromFilename, type UploadedDishPhoto } from '../dishPhotoQueue';
import { templateToCsv } from '../templates/menuTemplates';
import { ImportFilesPanel } from './ImportFilesPanel';
import { ManualQuickGrid } from './ManualQuickGrid';
import { manualRowsToText, type ManualMenuRow } from './importDraftState';
import { TemplatePickerPanel } from './TemplatePickerPanel';
import { MAX_SOURCE_FILES, pickAndUploadMenuFiles, type StagedMenuFile } from './uploadMenuSource';

export type ImportPanelMode = 'files' | 'templates' | 'text';
type TextSubMode = 'paste' | 'manual';

/**
 * Add Menu entry step (Clarke, 26 Dec 2026):
 * - Food photos (Take a food photo / Pick food photos from gallery, single or bulk) go straight
 *   into the existing DishDrawer side panel without OCR.
 * - Menu files (PDF, CSV, Excel, Word) go into AI/document reading.
 * - Starter menu templates let venues pick a curated template and customize dishes & prices.
 * - Manual or paste text (plus direct single dish entry).
 * - Website link stays supported on the backend and is hidden from this UI for now.
 */
export function ImportMethodStep({
  venueId,
  currency,
  currencySymbol,
  initialMode = 'files',
  busy,
  serverError,
  onClearError,
  onDishPhotos,
  onAddSingleDish,
  onStart,
}: {
  venueId: string;
  currency: string;
  currencySymbol: string;
  initialMode?: ImportPanelMode;
  busy: boolean;
  serverError?: string | null;
  onClearError?: () => void;
  /** Opens DishDrawer directly with 1 or many uploaded food photos. */
  onDishPhotos?: (photos: UploadedDishPhoto[]) => void;
  /** Opens DishDrawer empty to configure one dish from scratch. */
  onAddSingleDish?: () => void;
  onStart: (request: MenuImportCreateRequest) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [mode, setMode] = useState<ImportPanelMode>(initialMode);
  const [files, setFiles] = useState<StagedMenuFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState<'camera' | 'gallery' | null>(null);
  const [textSub, setTextSub] = useState<TextSubMode>('paste');
  const [pastedText, setPastedText] = useState('');
  const [manualRows, setManualRows] = useState<ManualMenuRow[]>([
    { id: 'r1', category: 'Mains', name: '', price: '' },
    { id: 'r2', category: 'Mains', name: '', price: '' },
    { id: 'r3', category: 'Drinks', name: '', price: '' },
  ]);
  const [error, setError] = useState<string | null>(null);

  const snapFoodPhoto = async () => {
    setError(null);
    onClearError?.();
    setUploadingPhoto('camera');
    const res = await pickAndUploadImage(venueId, 'dish_photo', { cameraOnly: true });
    setUploadingPhoto(null);
    if (res.ok) {
      onDishPhotos?.([
        {
          mediaId: res.mediaId,
          previewUrl: res.previewUrl,
          suggestedName: guessDishNameFromFilename(res.filename),
        },
      ]);
    } else if (res.reason !== 'cancelled') {
      setError(t(`ownerKit.upload.${res.reason}`));
    }
  };

  const pickGalleryPhotos = async () => {
    setError(null);
    onClearError?.();
    setUploadingPhoto('gallery');
    const res = await pickAndUploadImages(venueId, 'dish_photo', MAX_SOURCE_FILES);
    setUploadingPhoto(null);
    if (res.ok) {
      onDishPhotos?.(
        res.photos.map((p) => ({
          mediaId: p.mediaId,
          previewUrl: p.previewUrl,
          suggestedName: guessDishNameFromFilename(p.filename),
        })),
      );
    } else if (res.reason !== 'cancelled') {
      setError(t(`ownerKit.upload.${res.reason}`));
    }
  };

  const pickMenuFiles = async (cameraOnly = false) => {
    setError(null);
    onClearError?.();
    const remaining = MAX_SOURCE_FILES - files.length;
    if (remaining <= 0) {
      setError(t('ownerMenu.import.errMaxFiles', { max: MAX_SOURCE_FILES }));
      return;
    }
    setUploading(true);
    const result = await pickAndUploadMenuFiles(venueId, remaining, cameraOnly);
    setUploading(false);
    if (result.ok) setFiles((prev) => [...prev, ...result.files]);
    else if (result.reason !== 'cancelled') {
      setError(result.detail ?? t(`ownerMenu.import.err.${result.reason}`));
    }
  };

  const submitFiles = () => {
    setError(null);
    onClearError?.();
    if (files.length === 0) return setError(t('ownerMenu.import.errNeedFiles'));
    const allLocalCsv = files.every((f) => Boolean(f.localText));
    if (allLocalCsv) {
      const combined = files
        .map((f, idx) => {
          const text = (f.localText ?? '').trim();
          if (idx === 0) return text;
          // Drop duplicate header line when combining multiple CSV files.
          const lines = text.split(/\r?\n/);
          return lines.length > 1 ? lines.slice(1).join('\n') : text;
        })
        .filter(Boolean)
        .join('\n');
      onStart({ mode: 'text', text: combined });
      return;
    }
    const uploaded = files.filter((f) => !f.mediaId.startsWith('local_csv_'));
    if (uploaded.length !== files.length) {
      return setError(t('ownerMenu.import.errMixCsv'));
    }
    onStart({
      mode: 'files',
      files: uploaded.map(({ mediaId, filename, contentType }) => ({
        mediaId,
        filename,
        contentType,
      })),
    });
  };

  const submitText = () => {
    setError(null);
    onClearError?.();
    const body = textSub === 'paste' ? pastedText.trim() : manualRowsToText(manualRows);
    if (!body) {
      return setError(
        t(textSub === 'paste' ? 'ownerMenu.import.errText' : 'ownerMenu.import.errManual'),
      );
    }
    onStart({ mode: 'text', text: body });
  };

  const importCards: {
    id: ImportPanelMode;
    icon: typeof FileUp;
    title: string;
    subtitle: string;
  }[] = [
    {
      id: 'files',
      icon: FileUp,
      title: t('ownerMenu.import.optFiles'),
      subtitle: t('ownerMenu.import.optFilesSub'),
    },
    {
      id: 'templates',
      icon: LayoutTemplate,
      title: t('ownerMenu.import.optTemplates'),
      subtitle: t('ownerMenu.import.optTemplatesSub'),
    },
    {
      id: 'text',
      icon: FileText,
      title: t('ownerMenu.import.optText'),
      subtitle: t('ownerMenu.import.optTextSub'),
    },
  ];

  const activeError = error ?? serverError ?? null;
  const photoBusy = uploadingPhoto !== null;

  return (
    <View style={styles.stack}>
      {onDishPhotos ? (
        <View style={styles.options}>
          <Pressable
            accessibilityRole="button"
            disabled={!canPickImages || photoBusy}
            onPress={() => void snapFoodPhoto()}
            style={[
              styles.card,
              {
                borderColor: theme.line,
                backgroundColor: theme.surface,
                opacity: !canPickImages || photoBusy ? 0.6 : 1,
              },
            ]}
          >
            <View
              style={[styles.iconBox, { backgroundColor: theme.wash, borderColor: theme.line }]}
            >
              <Camera size={18} color={theme.text} strokeWidth={2} />
            </View>
            <View style={styles.cardBody}>
              <Text variant="body-strong" style={{ color: theme.text }}>
                {uploadingPhoto === 'camera'
                  ? t('ownerKit.upload.uploading')
                  : t('ownerMenu.import.optFoodCamera')}
              </Text>
              <Text variant="caption" style={{ color: theme.muted }}>
                {t('ownerMenu.import.optFoodCameraSub')}
              </Text>
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={!canPickImages || photoBusy}
            onPress={() => void pickGalleryPhotos()}
            style={[
              styles.card,
              {
                borderColor: theme.line,
                backgroundColor: theme.surface,
                opacity: !canPickImages || photoBusy ? 0.6 : 1,
              },
            ]}
          >
            <View
              style={[styles.iconBox, { backgroundColor: theme.wash, borderColor: theme.line }]}
            >
              <Images size={18} color={theme.text} strokeWidth={2} />
            </View>
            <View style={styles.cardBody}>
              <Text variant="body-strong" style={{ color: theme.text }}>
                {uploadingPhoto === 'gallery'
                  ? t('ownerKit.upload.uploading')
                  : t('ownerMenu.import.optFoodGallery')}
              </Text>
              <Text variant="caption" style={{ color: theme.muted }}>
                {t('ownerMenu.import.optFoodGallerySub')}
              </Text>
            </View>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.options}>
        {importCards.map(({ id, icon: Icon, title, subtitle }) => {
          const active = mode === id;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              aria-checked={active}
              onPress={() => {
                setMode(id);
                setError(null);
                onClearError?.();
              }}
              style={[
                styles.card,
                {
                  borderColor: active ? theme.text : theme.line,
                  backgroundColor: active ? theme.surface : theme.wash,
                },
              ]}
            >
              <View
                style={[
                  styles.iconBox,
                  {
                    backgroundColor: active ? theme.fill : theme.surface,
                    borderColor: theme.line,
                  },
                ]}
              >
                <Icon size={18} color={active ? theme.onFill : theme.text} strokeWidth={2} />
              </View>
              <View style={styles.cardBody}>
                <Text variant="body-strong" style={{ color: theme.text }}>
                  {title}
                </Text>
                <Text variant="caption" style={{ color: theme.muted }}>
                  {subtitle}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.panel, { borderColor: theme.line, backgroundColor: theme.surface }]}>
        {mode === 'files' ? (
          <ImportFilesPanel
            files={files}
            uploading={uploading}
            busy={busy}
            onPick={() => void pickMenuFiles(false)}
            onSnapPrinted={() => void pickMenuFiles(true)}
            onRemove={(mediaId) => setFiles((prev) => prev.filter((f) => f.mediaId !== mediaId))}
            onSubmit={submitFiles}
          />
        ) : null}

        {mode === 'templates' ? (
          <TemplatePickerPanel
            currency={currency}
            busy={busy}
            onUseTemplate={(tpl) => {
              setError(null);
              onClearError?.();
              onStart({ mode: 'text', text: templateToCsv(tpl) });
            }}
          />
        ) : null}

        {mode === 'text' ? (
          <View style={styles.panelStack}>
            <Segmented
              label={t('ownerMenu.import.optText')}
              equal
              value={textSub}
              onChange={setTextSub}
              options={[
                { id: 'paste', label: t('ownerMenu.import.tabPaste') },
                { id: 'manual', label: t('ownerMenu.import.tabManual') },
              ]}
            />
            {textSub === 'paste' ? (
              <TextField
                value={pastedText}
                onChangeText={setPastedText}
                placeholder={t('ownerMenu.import.pasteHint')}
                placeholderTextColor={theme.meta}
                multiline
                textAlignVertical="top"
                accessibilityLabel={t('ownerMenu.import.tabPaste')}
                style={[
                  styles.textarea,
                  { color: theme.text, borderColor: theme.line, backgroundColor: theme.surface },
                ]}
              />
            ) : (
              <ManualQuickGrid
                rows={manualRows}
                currencySymbol={currencySymbol}
                onChange={setManualRows}
              />
            )}
            <Button
              label={t(
                textSub === 'paste' ? 'ownerMenu.import.readText' : 'ownerMenu.import.reviewManual',
              )}
              loading={busy}
              onPress={submitText}
            />
            {onAddSingleDish ? (
              <Button
                label={t('ownerMenu.import.addOneDish')}
                tone="ghost"
                size="md"
                onPress={onAddSingleDish}
              />
            ) : null}
          </View>
        ) : null}
      </View>

      {activeError ? (
        <Text variant="caption" accessibilityLiveRegion="polite" style={{ color: theme.error }}>
          {activeError}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[3] },
  options: { gap: tokens.space[2] },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    padding: tokens.space[3],
    borderRadius: 10,
    borderWidth: 1.5,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1, gap: 2 },
  panel: {
    borderRadius: 10,
    borderWidth: 1,
    padding: tokens.space[4],
  },
  panelStack: { gap: tokens.space[3] },
  textarea: {
    minHeight: 140,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: fontFamily.regular,
  },
});
