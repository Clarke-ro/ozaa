import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { UtensilsCrossed } from 'lucide-react-native';
import type { MenuItem } from '@/lib/api/types';
import { photoBadgeOf } from '@/lib/menuImport/photoStudioRules';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { fontFamily, useTheme } from '@/ui/theme';
import { Segmented, ToneTag } from '../../../kit';

type ViewMode = 'split' | 'before' | 'after';

/**
 * Interactive Before/After comparison stage for the selected dish in Photo Studio.
 * Supports Before / Split / After comparison plus direct tap-to-slide split position,
 * and quick 1-tap Clean cutout, Studio retouch, and Original undo buttons.
 */
export function BeforeAfterPreview({
  item,
  busy,
  onCutout,
  onRetouch,
  onRevert,
}: {
  item: MenuItem;
  busy: boolean;
  onCutout: () => void;
  onRetouch: () => void;
  onRevert: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [mode, setMode] = useState<ViewMode>('split');
  const [splitRatio, setSplitRatio] = useState(0.5);
  const [stageWidth, setStageWidth] = useState(0);

  const badge = photoBadgeOf(item.photo);
  const beforeUrl = item.photo?.originalUrl ?? item.photo?.url ?? null;
  const afterPhoto = item.photo;
  const canCompare = Boolean(item.photo?.originalUrl && item.photo?.url);
  const canRevert = badge === 'cutout' || badge === 'retouched' || badge === 'sample';
  const hasRealPhoto = Boolean(item.photo && !item.photo.sample);

  const dividerPct = mode === 'before' ? 100 : mode === 'after' ? 0 : Math.round(splitRatio * 100);

  return (
    <View style={[styles.card, { borderColor: theme.line, backgroundColor: theme.white }]}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <Text variant="body-strong" numberOfLines={1}>
            {item.name.en}
          </Text>
          <ToneTag
            label={t(`ownerMenu.studio.badge.${badge}`)}
            tone={
              badge === 'retouched'
                ? 'success'
                : badge === 'cutout'
                  ? 'info'
                  : badge === 'sample'
                    ? 'order'
                    : 'bill'
            }
          />
        </View>
        {canCompare ? (
          <Segmented
            label={t('ownerMenu.studio.compareMode')}
            value={mode}
            onChange={setMode}
            options={[
              { id: 'before', label: t('ownerMenu.studio.before') },
              { id: 'split', label: t('ownerMenu.studio.split') },
              { id: 'after', label: t('ownerMenu.studio.after') },
            ]}
          />
        ) : null}
      </View>

      <Pressable
        onLayout={(e) => setStageWidth(e.nativeEvent.layout.width)}
        onPress={(e) => {
          if (!canCompare || stageWidth <= 0) return;
          const ratio = Math.max(0.12, Math.min(0.88, e.nativeEvent.locationX / stageWidth));
          setMode('split');
          setSplitRatio(ratio);
        }}
        accessibilityRole="button"
        accessibilityLabel={t('ownerMenu.studio.stageA11y', { name: item.name.en })}
        style={[styles.stage, { backgroundColor: theme.wash, borderColor: theme.line }]}
      >
        {afterPhoto ? (
          <>
            {/* Studio / After layer */}
            <View style={[styles.afterCanvas, { backgroundColor: theme.white }]}>
              <VenueImage
                url={afterPhoto.url}
                alt={item.name.en}
                transparent={Boolean(afterPhoto.cutout)}
                fit={afterPhoto.cutout ? 'contain' : 'cover'}
                style={afterPhoto.cutout ? styles.cutoutImg : styles.fullImg}
              />
            </View>

            {/* Original / Before clipped layer */}
            {canCompare && beforeUrl && dividerPct > 0 ? (
              <View style={[styles.beforeClip, { width: `${dividerPct}%` }]}>
                <VenueImage
                  url={beforeUrl}
                  alt={t('ownerMenu.studio.before')}
                  style={[styles.fullImg, stageWidth > 0 ? { width: stageWidth } : undefined]}
                />
              </View>
            ) : null}

            {/* Crisp vertical divider handle */}
            {canCompare && mode === 'split' ? (
              <View
                pointerEvents="none"
                style={[styles.divider, { left: `${dividerPct}%`, backgroundColor: theme.white }]}
              >
                <View style={[styles.handle, { backgroundColor: theme.text }]} />
              </View>
            ) : null}

            {canCompare ? (
              <View pointerEvents="none" style={styles.corners}>
                <View style={[styles.cornerPill, { backgroundColor: theme.text }]}>
                  <Text variant="caption" style={[styles.cornerText, { color: theme.white }]}>
                    {t('ownerMenu.studio.before')}
                  </Text>
                </View>
                <View style={[styles.cornerPill, { backgroundColor: theme.fill }]}>
                  <Text variant="caption" style={[styles.cornerText, { color: theme.white }]}>
                    {t('ownerMenu.studio.after')}
                  </Text>
                </View>
              </View>
            ) : null}
          </>
        ) : (
          <View style={styles.emptyStage}>
            <UtensilsCrossed size={28} color={theme.meta} />
            <Text variant="caption" style={{ color: theme.muted }}>
              {t('ownerMenu.studio.noPhotoYet')}
            </Text>
          </View>
        )}
      </Pressable>

      <View style={styles.actions}>
        {hasRealPhoto ? (
          <>
            <Button
              label={t('ownerMenu.studio.cleanCutout')}
              tone="secondary"
              size="md"
              disabled={busy}
              onPress={onCutout}
            />
            <Button
              label={t('ownerMenu.studio.retouch')}
              tone="secondary"
              size="md"
              disabled={busy}
              onPress={onRetouch}
            />
          </>
        ) : null}
        {canRevert ? (
          <Button
            label={t('ownerMenu.studio.revert')}
            tone="ghost"
            size="md"
            disabled={busy}
            onPress={onRevert}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: tokens.space[3],
    gap: tokens.space[3],
  },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
  titleWrap: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2], flexShrink: 1 },
  stage: {
    height: 220,
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  afterCanvas: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  beforeClip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  fullImg: { width: '100%', height: '100%' },
  cutoutImg: {
    width: '100%',
    height: '100%',
    filter: 'drop-shadow(0 12px 20px rgba(17, 17, 17, 0.16))',
  },
  divider: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    marginLeft: -1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: {
    width: 14,
    height: 36,
    borderRadius: 7,
  },
  corners: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cornerPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    opacity: 0.9,
  },
  cornerText: { fontSize: 11, fontFamily: fontFamily.strong },
  emptyStage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[2] },
});
