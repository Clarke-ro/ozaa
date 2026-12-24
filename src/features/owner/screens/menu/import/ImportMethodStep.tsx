import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import FileText from 'lucide-react-native/icons/file-text';
import FileUp from 'lucide-react-native/icons/file-up';
import Globe from 'lucide-react-native/icons/globe';
import type { MenuImportCreateRequest, MenuImportMode } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { fontFamily, useTheme } from '@/ui/theme';
import { Segmented } from '../../../kit';
import { ImportFilesPanel } from './ImportFilesPanel';
import { ManualQuickGrid } from './ManualQuickGrid';
import { manualRowsToText, normalizeWebsiteUrl, type ManualMenuRow } from './importDraftState';
import { MAX_SOURCE_FILES, pickAndUploadMenuFiles, type StagedMenuFile } from './uploadMenuSource';

type TextSubMode = 'paste' | 'manual';

/**
 * Add Menu entry step with exactly 3 clean methods (Clarke, 19 Dec 2026):
 * 1. Capture or upload file (photos, PDF, CSV, Excel, Word — up to 12 files)
 * 2. Website link
 * 3. Manual or paste text
 */
export function ImportMethodStep({
  venueId,
  currencySymbol,
  busy,
  serverError,
  onClearError,
  onStart,
}: {
  venueId: string;
  currencySymbol: string;
  busy: boolean;
  serverError?: string | null;
  onClearError?: () => void;
  onStart: (request: MenuImportCreateRequest) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [mode, setMode] = useState<MenuImportMode>('files');
  const [files, setFiles] = useState<StagedMenuFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [url, setUrl] = useState('');
  const [textSub, setTextSub] = useState<TextSubMode>('paste');
  const [pastedText, setPastedText] = useState('');
  const [manualRows, setManualRows] = useState<ManualMenuRow[]>([
    { id: 'r1', category: 'Mains', name: '', price: '' },
    { id: 'r2', category: 'Mains', name: '', price: '' },
    { id: 'r3', category: 'Drinks', name: '', price: '' },
  ]);
  const [error, setError] = useState<string | null>(null);

  const pick = async (cameraOnly: boolean) => {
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

  const submitUrl = () => {
    setError(null);
    onClearError?.();
    const normalized = normalizeWebsiteUrl(url);
    if (!normalized) return setError(t('ownerMenu.import.errUrl'));
    onStart({ mode: 'url', url: normalized });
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

  const cards: { id: MenuImportMode; icon: typeof FileUp; title: string; subtitle: string }[] = [
    {
      id: 'files',
      icon: FileUp,
      title: t('ownerMenu.import.optFiles'),
      subtitle: t('ownerMenu.import.optFilesSub'),
    },
    {
      id: 'url',
      icon: Globe,
      title: t('ownerMenu.import.optUrl'),
      subtitle: t('ownerMenu.import.optUrlSub'),
    },
    {
      id: 'text',
      icon: FileText,
      title: t('ownerMenu.import.optText'),
      subtitle: t('ownerMenu.import.optTextSub'),
    },
  ];

  const activeError = error ?? serverError ?? null;

  return (
    <View style={styles.stack}>
      <View style={styles.options}>
        {cards.map(({ id, icon: Icon, title, subtitle }) => {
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
                  backgroundColor: active ? theme.white : theme.wash,
                },
              ]}
            >
              <View
                style={[
                  styles.iconBox,
                  { backgroundColor: active ? theme.fill : theme.white, borderColor: theme.line },
                ]}
              >
                <Icon size={18} color={active ? theme.white : theme.text} strokeWidth={2} />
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

      <View style={[styles.panel, { borderColor: theme.line, backgroundColor: theme.white }]}>
        {mode === 'files' ? (
          <ImportFilesPanel
            files={files}
            uploading={uploading}
            busy={busy}
            onPick={(cameraOnly) => void pick(cameraOnly)}
            onRemove={(mediaId) => setFiles((prev) => prev.filter((f) => f.mediaId !== mediaId))}
            onSubmit={submitFiles}
          />
        ) : null}

        {mode === 'url' ? (
          <View style={styles.panelStack}>
            <TextField
              value={url}
              onChangeText={setUrl}
              placeholder={t('ownerMenu.import.urlHint')}
              placeholderTextColor={theme.meta}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              accessibilityLabel={t('ownerMenu.import.optUrl')}
              style={[
                styles.input,
                { color: theme.text, borderColor: theme.line, backgroundColor: theme.white },
              ]}
            />
            <Button
              label={t('ownerMenu.import.readUrl')}
              loading={busy}
              disabled={!url.trim()}
              onPress={submitUrl}
            />
          </View>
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
                  { color: theme.text, borderColor: theme.line, backgroundColor: theme.white },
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
  stack: { gap: tokens.space[4] },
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
  input: {
    height: 44,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 15,
    fontFamily: fontFamily.regular,
  },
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
