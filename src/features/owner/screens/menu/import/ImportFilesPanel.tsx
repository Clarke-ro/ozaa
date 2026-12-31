import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Camera from 'lucide-react-native/icons/camera';
import FileUp from 'lucide-react-native/icons/file-up';
import X from 'lucide-react-native/icons/x';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { canPickMenuFiles, type StagedMenuFile } from './uploadMenuSource';

/**
 * Clean straight-edged menu upload panel: upload PDF, CSV, Excel, Word or snap a printed menu
 * photo — all feeding into the same animated reading and pre-filled review pipeline.
 */
export function ImportFilesPanel({
  files,
  uploading,
  busy,
  onPick,
  onSnapPrinted,
  onRemove,
  onSubmit,
}: {
  files: StagedMenuFile[];
  uploading: boolean;
  busy: boolean;
  onPick: () => void;
  onSnapPrinted: () => void;
  onRemove: (mediaId: string) => void;
  onSubmit: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={styles.stack}>
      <View
        style={[
          styles.dropZone,
          {
            borderColor: files.length > 0 ? theme.text : theme.line,
            borderStyle: files.length > 0 ? 'solid' : 'dashed',
            backgroundColor: theme.wash,
          },
        ]}
      >
        <FileUp size={22} color={theme.text} strokeWidth={1.8} />
        <Text variant="body-strong" style={[styles.dropTitle, { color: theme.text }]}>
          {t('ownerMenu.import.dropTitle')}
        </Text>
        <View style={styles.pickRow}>
          <Pressable
            accessibilityRole="button"
            disabled={!canPickMenuFiles || uploading}
            onPress={onPick}
            style={({ pressed }) => [
              styles.snapBtn,
              {
                borderColor: theme.line,
                backgroundColor: pressed ? theme.line : theme.surface,
                opacity: !canPickMenuFiles || uploading ? 0.5 : 1,
              },
            ]}
          >
            <FileUp size={15} color={theme.text} strokeWidth={2} />
            <Text variant="caption" style={[styles.snapText, { color: theme.text }]}>
              {uploading ? t('ownerMenu.import.uploading') : t('ownerMenu.import.chooseFiles')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={!canPickMenuFiles || uploading}
            onPress={onSnapPrinted}
            style={({ pressed }) => [
              styles.snapBtn,
              {
                borderColor: theme.line,
                backgroundColor: pressed ? theme.line : theme.surface,
                opacity: !canPickMenuFiles || uploading ? 0.5 : 1,
              },
            ]}
          >
            <Camera size={15} color={theme.text} strokeWidth={2} />
            <Text variant="caption" style={[styles.snapText, { color: theme.text }]}>
              {t('ownerMenu.import.snapPrinted')}
            </Text>
          </Pressable>
        </View>
      </View>

      {files.length > 0 ? (
        <View style={styles.fileList}>
          {files.map((file) => (
            <View
              key={file.mediaId}
              style={[styles.filePill, { backgroundColor: theme.surface, borderColor: theme.line }]}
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
      ) : null}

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
  dropZone: {
    borderWidth: 1.5,
    borderRadius: 2,
    paddingVertical: tokens.space[5],
    paddingHorizontal: tokens.space[4],
    alignItems: 'center',
    gap: tokens.space[3],
  },
  dropTitle: { textAlign: 'center', fontSize: 13.5 },
  pickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: tokens.space[2],
  },
  snapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 2,
    borderWidth: 1,
  },
  snapText: { fontFamily: fontFamily.strong, fontSize: 13 },
  fileList: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  filePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 2,
    borderWidth: 1,
    maxWidth: '100%',
  },
  fileName: { maxWidth: 200, fontFamily: fontFamily.strong },
});
