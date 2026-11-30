import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { cardStyle } from '../../kit';
import type { Step } from './setupFlow';

/**
 * "Get started" (design canvas, 30 Nov 2026): a progress bar, then one row per step with a tick
 * when done, Start or Edit. Steps can be done in any order; each opens on its own. With all of
 * them done, the next things to do: print the table QR codes, or open the floor.
 */
export function SetupHub({
  venueName,
  items,
  done,
  onOpen,
}: {
  venueName: string;
  items: { step: Step; done: boolean }[];
  done: number;
  onOpen: (step: Step) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { wide } = useOwnerLayout();
  const total = items.length;
  const all = done === total;

  return (
    <View style={styles.stack}>
      <View style={styles.head}>
        <Text variant="display-m" accessibilityRole="header">
          {all ? t('ownerSetup.hub.allTitle') : t('ownerSetup.hub.title', { name: venueName })}
        </Text>
        <Text variant="body" style={{ color: theme.muted }}>
          {all ? t('ownerSetup.hub.allBody') : t('ownerSetup.hub.body')}
        </Text>
      </View>
      <View
        style={styles.progress}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t('ownerSetup.hub.progress', { done, total })}
      >
        <View style={[styles.track, { backgroundColor: theme.line }]}>
          <View
            style={[
              styles.fillBar,
              {
                width: `${(done / total) * 100}%`,
                backgroundColor: all ? theme.success : theme.fill,
              },
            ]}
          />
        </View>
        <Text variant="caption" style={styles.strong}>
          {t('ownerSetup.hub.progress', { done, total })}
        </Text>
      </View>
      <View style={styles.rows}>
        {items.map(({ step, done: isDone }) => (
          <Pressable
            key={step}
            accessibilityRole="button"
            accessibilityLabel={`${t(`ownerSetup.steps.${step}`)}, ${t(isDone ? 'ownerSetup.hub.edit' : 'ownerSetup.hub.start')}`}
            onPress={() => onOpen(step)}
            style={({ pressed }) => [cardStyle(theme), styles.row, pressed && { opacity: 0.75 }]}
          >
            <View
              style={[
                styles.dot,
                isDone
                  ? { backgroundColor: theme.success }
                  : { borderWidth: 2, borderColor: theme.line },
              ]}
            >
              {isDone ? <Check size={14} color={theme.white} strokeWidth={3} /> : null}
            </View>
            <View style={styles.words}>
              <Text variant="body-strong">{t(`ownerSetup.steps.${step}`)}</Text>
              <Text variant="caption" style={{ color: theme.muted }}>
                {t(`ownerSetup.hub.sub.${step}`)}
              </Text>
            </View>
            <Text
              variant="body"
              style={[styles.strong, { color: isDone ? theme.muted : theme.ink }]}
            >
              {t(isDone ? 'ownerSetup.hub.edit' : 'ownerSetup.hub.start')}
            </Text>
          </Pressable>
        ))}
      </View>
      {all ? (
        <View style={[styles.actions, wide && styles.actionsWide]}>
          <Button label={t('ownerSetup.printQr')} onPress={() => router.push('/owner/tables')} />
          <Button
            label={t('ownerSetup.openFloor')}
            tone="ghost"
            onPress={() => router.push('/owner/floor')}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[5] },
  head: { gap: tokens.space[2] },
  progress: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  fillBar: { height: '100%', borderRadius: 4 },
  strong: { fontFamily: fontFamily.strong },
  rows: { gap: tokens.space[3] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[4],
    padding: tokens.space[5],
    borderRadius: tokens.radius.lg,
  },
  dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: 2 },
  actions: { gap: tokens.space[2] },
  actionsWide: { flexDirection: 'row', alignItems: 'center' },
});
