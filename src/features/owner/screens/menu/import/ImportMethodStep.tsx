import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuImportCreateRequest } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ImportFilesPanel } from './ImportFilesPanel';
import { MAX_SOURCE_FILES, pickAndUploadMenuFiles, type StagedMenuFile } from './uploadMenuSource';

/**
 * Clean Menu Import entry step: shows ONLY the straight-edged "Import or snap menu" card
 * (Choose files + Snap printed menu + Read menu) with zero tabs, templates, or extra text.
 */
export function ImportMethodStep({
  venueId,
  busy,
  serverError,
  onClearError,
  onStart,
}: {
  venueId: string;
  busy: boolean;
  serverError?: string | null;
  onClearError?: () => void;
  onStart: (request: MenuImportCreateRequest) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [files, setFiles] = useState<StagedMenuFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const activeError = error ?? serverError ?? null;

  return (
    <View style={styles.stack}>
      <ImportFilesPanel
        files={files}
        uploading={uploading}
        busy={busy}
        onPick={() => void pickMenuFiles(false)}
        onSnapPrinted={() => void pickMenuFiles(true)}
        onRemove={(mediaId) => setFiles((prev) => prev.filter((f) => f.mediaId !== mediaId))}
        onSubmit={submitFiles}
      />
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
});
