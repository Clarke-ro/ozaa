import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Check from 'lucide-react-native/icons/check';
import CircleAlert from 'lucide-react-native/icons/circle-alert';
import type { MenuImportJob } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { deriveImportSteps } from './importReadingSteps';

/**
 * Clean 4-layer animated menu reading screen:
 * Reading menu -> Extracting dishes, photos & prices -> Filling dish fields -> Ready for review.
 * Each layer ticks off green as extraction progresses, with minimal file rows below.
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
  const pct = Math.max(10, Math.min(100, job.progressPercent));
  const steps = deriveImportSteps(job);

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

      <View
        style={[styles.stepList, { borderColor: theme.line, backgroundColor: theme.surface }]}
        accessibilityLiveRegion="polite"
      >
        {steps.map((step, index) => {
          const done = step.state === 'done';
          const active = step.state === 'active';
          return (
            <View
              key={step.id}
              style={[
                styles.stepRow,
                index > 0 && {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: theme.line,
                },
                step.state === 'pending' && styles.pendingRow,
              ]}
            >
              <View
                style={[
                  styles.stepBadge,
                  done
                    ? { backgroundColor: theme.success, borderColor: theme.success }
                    : active
                      ? { backgroundColor: theme.tint, borderColor: theme.fill }
                      : { backgroundColor: theme.wash, borderColor: theme.line },
                ]}
              >
                {done ? (
                  <Check size={13} color="#FFFFFF" strokeWidth={3} />
                ) : active ? (
                  <ActivityIndicator size="small" color={theme.fill} />
                ) : (
                  <View style={[styles.pendingDot, { backgroundColor: theme.meta }]} />
                )}
              </View>
              <View style={styles.stepCopy}>
                <Text
                  variant="body-strong"
                  style={[styles.stepTitle, { color: done || active ? theme.text : theme.muted }]}
                >
                  {t(`ownerMenu.import.steps.${step.id}`)}
                </Text>
                <Text variant="caption" style={{ color: theme.muted }}>
                  {t(`ownerMenu.import.stepSub.${step.id}`)}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      {job.statusText ? (
        <Text variant="caption" style={[styles.centeredText, { color: theme.muted }]}>
          {job.statusText}
        </Text>
      ) : null}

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
    paddingVertical: tokens.space[6],
    paddingHorizontal: tokens.space[2],
    gap: tokens.space[4],
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredText: { textAlign: 'center', maxWidth: 360 },
  track: {
    width: '100%',
    maxWidth: 380,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  bar: { height: '100%', borderRadius: 2 },
  stepList: {
    width: '100%',
    maxWidth: 380,
    borderWidth: 1,
    borderRadius: 2,
    overflow: 'hidden',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingHorizontal: tokens.space[3] + 2,
    paddingVertical: tokens.space[3],
  },
  pendingRow: { opacity: 0.55 },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingDot: { width: 6, height: 6, borderRadius: 3 },
  stepCopy: { flex: 1, gap: 1 },
  stepTitle: { fontSize: 13.5, lineHeight: 18 },
  fileList: {
    width: '100%',
    maxWidth: 380,
    borderTopWidth: 1,
    paddingTop: tokens.space[3],
    gap: tokens.space[2],
  },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  dot: { width: 7, height: 7, borderRadius: 4 },
  fileName: { flex: 1, fontFamily: fontFamily.strong },
  actions: { flexDirection: 'row', gap: tokens.space[2], marginTop: tokens.space[2] },
});
