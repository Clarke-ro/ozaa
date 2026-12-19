import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { canPickMenuFiles, MAX_SOURCE_FILES, type StagedMenuFile } from './uploadMenuSource';

/** File & camera upload panel inside option 1 ("Capture or upload file"). */
export function ImportFilesPanel({
  files,
  uploading,
  busy,
  onPick,
  onRemove,
  onSubmit,
}: {
  files: StagedMenuFile[];
  uploading: boolean;
  busy: boolean;
  onPick: (cameraOnly: boolean) => void;
  onRemove: (mediaId: string) => void;
  onSubmit: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={styles.stack}>
      <View style={styles.pickRow}>
        <Button
          label={uploading ? t('ownerMenu.import.uploading') : t('ownerMenu.import.chooseFiles')}
          tone="secondary"
          size="md"
          loading={uploading}
          disabled={!canPickMenuFiles || uploading}
          onPress={() => onPick(false)}
        />
        <Button
          label={t('ownerMenu.import.takePhoto')}
          tone="secondary"
          size="md"
          disabled={!canPickMenuFiles || uploading}
          onPress={() => onPick(true)}
        />
      </View>

      {files.length > 0 ? (
        <View style={styles.fileList}>
          {files.map((file) => (
            <View
              key={file.mediaId}
              style={[styles.filePill, { backgroundColor: theme.wash, borderColor: theme.line }]}
            >
              <Text
                variant="caption"
                numberOfLines={1}
                style={[styles.fileName, { color: theme.text }]}
              >
                {file.filename}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('ownerMenu.import.removeFile', { name: file.filename })}
                onPress={() => onRemove(file.mediaId)}
              >
                <X size={14} color={theme.muted} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : (
        <Text variant="caption" style={{ color: theme.muted }}>
          {t('ownerMenu.import.filesHint', { max: MAX_SOURCE_FILES })}
        </Text>
      )}

      <Button
        label={t('ownerMenu.import.readFiles')}
        loading={busy}
        disabled={files.length === 0 || uploading}
        onPress={onSubmit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[3] },
  pickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  fileList: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  filePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    maxWidth: '100%',
  },
  fileName: { maxWidth: 200, fontFamily: fontFamily.strong },
});
