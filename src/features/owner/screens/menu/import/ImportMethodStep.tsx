import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuImportCreateRequest } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { fontFamily, useTheme } from '@/ui/theme';
import { canPickImages, pickAndUploadImages } from '../../../data/uploadImage';
import { Segmented } from '../../../kit';
import { guessDishNameFromFilename, type UploadedDishPhoto } from '../dishPhotoQueue';
import { templateToCsv } from '../templates/menuTemplates';
import { ImportFilesPanel } from './ImportFilesPanel';
import { ManualQuickGrid } from './ManualQuickGrid';
import { manualRowsToText, type ManualMenuRow } from './importDraftState';
import { TemplatePickerPanel } from './TemplatePickerPanel';
import { MAX_SOURCE_FILES, pickAndUploadMenuFiles, type StagedMenuFile } from './uploadMenuSource';

export type ImportPanelMode = 'files' | 'text' | 'templates';
type TextSubMode = 'paste' | 'manual';

/**
 * Clean Menu Import entry step: opens straight to the straight-edged "Import or snap menu"
 * card with minimal File / Text / Templates tabs and zero option-list clutter or inline copy.
 * Website link stays supported on the backend and hidden from this UI for now.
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
  /** Opens DishDrawer directly with 1 or many uploaded food photos without OCR. */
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
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [textSub, setTextSub] = useState<TextSubMode>('paste');
  const [pastedText, setPastedText] = useState('');
  const [manualRows, setManualRows] = useState<ManualMenuRow[]>([
    { id: 'r1', category: 'Mains', name: '', price: '' },
    { id: 'r2', category: 'Mains', name: '', price: '' },
    { id: 'r3', category: 'Drinks', name: '', price: '' },
  ]);
  const [error, setError] = useState<string | null>(null);

  const pickGalleryPhotos = async () => {
    setError(null);
    onClearError?.();
    setUploadingGallery(true);
    const res = await pickAndUploadImages(venueId, 'dish_photo', MAX_SOURCE_FILES);
    setUploadingGallery(false);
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

  const activeError = error ?? serverError ?? null;

  return (
    <View style={styles.stack}>
      <Segmented<ImportPanelMode>
        equal
        label={t('ownerMenu.import.sourceLabel')}
        value={mode}
        onChange={(next) => {
          setMode(next);
          setError(null);
          onClearError?.();
        }}
        options={[
          { id: 'files', label: t('ownerMenu.import.tabFiles') },
          { id: 'text', label: t('ownerMenu.import.tabText') },
          { id: 'templates', label: t('ownerMenu.import.tabTemplates') },
        ]}
      />

      {mode === 'files' ? (
        <View style={styles.panelStack}>
          <ImportFilesPanel
            files={files}
            uploading={uploading}
            busy={busy}
            onPick={() => void pickMenuFiles(false)}
            onSnapPrinted={() => void pickMenuFiles(true)}
            onRemove={(mediaId) => setFiles((prev) => prev.filter((f) => f.mediaId !== mediaId))}
            onSubmit={submitFiles}
          />
          {onDishPhotos ? (
            <Button
              label={
                uploadingGallery
                  ? t('ownerKit.upload.uploading')
                  : t('ownerMenu.import.optFoodGallery')
              }
              tone="ghost"
              size="md"
              loading={uploadingGallery}
              disabled={!canPickImages || uploadingGallery}
              onPress={() => void pickGalleryPhotos()}
            />
          ) : null}
        </View>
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
  panelStack: { gap: tokens.space[3] },
  textarea: {
    minHeight: 140,
    borderWidth: 1,
    borderRadius: 2,
    padding: 12,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: fontFamily.regular,
  },
});
