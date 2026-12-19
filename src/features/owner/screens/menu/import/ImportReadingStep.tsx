import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import CircleAlert from 'lucide-react-native/icons/circle-alert';
import type { MenuImportJob } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';

/**
 * Ultra-clean Reading UI (Clarke, 19 Dec 2026): calm centered layout, thin monochrome progress
 * bar, single live status line, and minimal file ticks — zero clutter or decorative sparkles.
 */
export function ImportReadingStep({
  job,
  onCancel,
  onRetry,
}: {
  job: MenuImportJob;
  onCancel: () => void;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const failed = job.status === 'failed';
  const pct = Math.max(8, Math.min(100, job.progressPercent));

  if (failed) {
    return (
      <View style={styles.center}>
        <View style={[styles.badge, { backgroundColor: theme.wash }]}>
          <CircleAlert size={22} color={theme.error} />
        </View>
        <Text variant="title" style={styles.centeredText}>
          {t('ownerMenu.import.failedTitle')}
        </Text>
        <Text variant="body" style={[styles.centeredText, { color: theme.muted }]}>
          {job.error ?? t('ownerMenu.import.failedBody')}
        </Text>
        <View style={styles.actions}>
          <Button label={t('ownerMenu.import.tryAgain')} onPress={onRetry} />
          <Button label={t('common.back')} tone="ghost" onPress={onCancel} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.center}>
      <Text variant="title" style={styles.centeredText}>
        {t('ownerMenu.import.readingTitle')}
      </Text>

      <View
        style={[styles.track, { backgroundColor: theme.line }]}
        accessible
        accessibilityRole="progressbar"
        accessibilityValue={{ now: pct, min: 0, max: 100 }}
      >
        <View style={[styles.bar, { width: `${pct}%`, backgroundColor: theme.fill }]} />
      </View>

      <Text variant="caption" style={[styles.centeredText, { color: theme.muted }]}>
        {job.statusText}
      </Text>

      {job.files.length > 0 ? (
        <View style={[styles.fileList, { borderTopColor: theme.line }]}>
          {job.files.map((file) => {
            const dotColor =
              file.status === 'done'
                ? theme.success
                : file.status === 'failed'
                  ? theme.error
                  : file.status === 'reading'
                    ? theme.fill
                    : theme.meta;
            return (
              <View key={file.mediaId} style={styles.fileRow}>
                <View style={[styles.dot, { backgroundColor: dotColor }]} />
                <Text
                  variant="caption"
                  numberOfLines={1}
                  style={[styles.fileName, { color: theme.text }]}
                >
                  {file.filename}
                </Text>
                <Text variant="caption" style={{ color: theme.muted }}>
                  {file.status === 'done'
                    ? t('ownerMenu.import.fileDone', { count: file.itemsFound })
                    : t(`ownerMenu.import.fileStatus.${file.status}`)}
                </Text>
              </View>
            );
          })}
        </View>
      ) : null}

      <Button label={t('common.cancel')} tone="ghost" size="md" onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: tokens.space[8],
    paddingHorizontal: tokens.space[4],
    gap: tokens.space[4],
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredText: { textAlign: 'center', maxWidth: 340 },
  track: {
    width: '100%',
    maxWidth: 320,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  bar: { height: '100%', borderRadius: 2 },
  fileList: {
    width: '100%',
    maxWidth: 340,
    borderTopWidth: 1,
    paddingTop: tokens.space[3],
    gap: tokens.space[2],
  },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  dot: { width: 7, height: 7, borderRadius: 4 },
  fileName: { flex: 1, fontFamily: fontFamily.strong },
  actions: { flexDirection: 'row', gap: tokens.space[2], marginTop: tokens.space[2] },
});
