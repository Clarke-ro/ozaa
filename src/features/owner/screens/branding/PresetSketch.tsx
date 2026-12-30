import { StyleSheet, View } from 'react-native';
import type { MenuDesignPreset } from '@/lib/api/types';
import { Text } from '@/ui/Text';

export type TemplateStageColors = {
  backdrop: string;
  accent: string;
  wash: string;
  banner: string;
  bannerAccent: string;
};

/** Stage & mini-phone preview colours per template (matching the approved template gallery). */
export const TEMPLATE_STAGE: Record<MenuDesignPreset, TemplateStageColors> = {
  studio_plate: {
    backdrop: '#4C1206',
    accent: '#C94A1E',
    wash: '#FFF8F4',
    banner: '#5E200B',
    bannerAccent: '#D96B27',
  },
  quick_order: {
    backdrop: '#779348',
    accent: '#708C3E',
    wash: '#F9FAF5',
    banner: '#5B4631',
    bannerAccent: '#A98A63',
  },
  editorial: {
    backdrop: '#C67B52',
    accent: '#D96B27',
    wash: '#FDF6F0',
    banner: '#5E230F',
    bannerAccent: '#E07A38',
  },
  showcase: {
    backdrop: '#855A6E',
    accent: '#A45A76',
    wash: '#FAF5F7',
    banner: '#6B3E26',
    bannerAccent: '#C98A54',
  },
};

/**
 * Miniature phone mockup of each menu template inside the owner's 2x2 Template Gallery.
 * Pure vector boxes — zero image fetches and zero impact on the guest JS bundle.
 */
export function PresetSketch({
  preset,
  compact = false,
}: {
  preset: MenuDesignPreset;
  compact?: boolean;
}) {
  const c = TEMPLATE_STAGE[preset];
  const phoneHeight = compact ? 156 : 228;

  const floatingDots = (
    <View style={styles.floatRow}>
      <View style={styles.floatDot} />
      <View style={styles.floatRight}>
        <View style={styles.floatDot} />
        <View style={styles.floatDot} />
        <View style={styles.floatDot} />
      </View>
    </View>
  );

  const metaInline = (
    <View style={styles.metaInline}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={styles.metaCol}>
          <View style={[styles.metaDot, { backgroundColor: c.accent }]} />
          <View style={styles.metaTextCol}>
            <View style={[styles.bar, styles.barDark, { width: '78%' }]} />
            <View style={[styles.barThin, { width: '62%' }]} />
          </View>
        </View>
      ))}
    </View>
  );

  const metaBoxed = (
    <View style={styles.metaBoxed}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.metaBoxCell, i > 0 && styles.metaBoxDivider]}>
          <View style={[styles.metaDot, { backgroundColor: c.accent }]} />
          <View style={[styles.bar, styles.barDark, { width: '64%' }]} />
          <View style={[styles.barThin, { width: '50%' }]} />
        </View>
      ))}
    </View>
  );

  const chips = (mode: 'pill' | 'square' | 'accent') => (
    <View style={styles.chipRow}>
      {[20, 30, 34, 24].map((w, i) => (
        <View
          key={i}
          style={[
            styles.chip,
            {
              width: w,
              borderRadius: mode === 'square' ? 3 : 99,
              backgroundColor: i === 0 ? c.accent : '#FFFFFF',
              borderColor: i === 0 ? c.accent : mode === 'accent' ? c.accent : '#E2E4E8',
            },
          ]}
        />
      ))}
    </View>
  );

  const elevatedRows = (
    <View style={styles.cardList}>
      {[0, 1].map((i) => (
        <View key={i} style={styles.elevCard}>
          <View
            style={[styles.elevThumb, { backgroundColor: i === 0 ? c.banner : c.bannerAccent }]}
          />
          <View style={styles.elevCopy}>
            <View style={[styles.bar, styles.barDark, { width: '74%' }]} />
            <View style={[styles.barThin, { width: '92%' }]} />
            <View style={styles.elevFoot}>
              <View style={[styles.bar, { width: 24, backgroundColor: c.accent }]} />
              <View style={styles.plusDot}>
                <Text style={styles.plusText}>+</Text>
              </View>
            </View>
          </View>
        </View>
      ))}
    </View>
  );

  return (
    <View style={[styles.phone, { height: phoneHeight, backgroundColor: c.wash }]}>
      {preset === 'studio_plate' ? (
        <View style={styles.pad}>
          <View style={[styles.roundedHero, { backgroundColor: c.banner }]}>
            {floatingDots}
            <View style={[styles.heroOrb, { backgroundColor: c.bannerAccent }]} />
          </View>
          <View style={[styles.leftLogo, { backgroundColor: c.accent }]} />
          <View
            style={[styles.bar, styles.barDark, { width: '54%', marginTop: 4, marginBottom: 4 }]}
          />
          {metaInline}
          {chips('pill')}
          <View style={[styles.bar, { width: '34%', backgroundColor: c.accent, marginTop: 4 }]} />
          <View style={styles.grid2}>
            {[0, 1].map((i) => (
              <View key={i} style={styles.gridCard}>
                <View
                  style={[
                    styles.gridPhoto,
                    { backgroundColor: i === 0 ? c.banner : c.bannerAccent },
                  ]}
                />
                <View style={styles.gridCardBody}>
                  <View style={[styles.bar, styles.barDark, { width: '80%' }]} />
                  <View style={[styles.barThin, { width: '65%' }]} />
                  <View
                    style={[styles.bar, { width: 22, backgroundColor: c.accent, marginTop: 2 }]}
                  />
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {preset === 'quick_order' ? (
        <View style={styles.fill}>
          <View style={styles.cleanTopBar}>
            <View style={styles.cleanBrand}>
              <View style={[styles.smallLogo, { backgroundColor: c.accent }]} />
              <View style={[styles.bar, styles.barDark, { width: 42 }]} />
            </View>
            <View style={styles.floatRight}>
              <View style={styles.cleanDot} />
              <View style={styles.cleanDot} />
              <View style={styles.cleanDot} />
            </View>
          </View>
          <View style={[styles.fullHero, { backgroundColor: c.banner }]}>
            <View style={[styles.heroOrb, { backgroundColor: c.bannerAccent }]} />
          </View>
          <View style={[styles.pad, { backgroundColor: '#FFFFFF' }]}>
            {metaInline}
            {chips('square')}
          </View>
          <View style={styles.pad}>
            <View style={[styles.bar, styles.barDark, { width: '36%', marginBottom: 4 }]} />
            {[0, 1, 2].map((i) => (
              <View key={i} style={styles.cleanRow}>
                <View
                  style={[
                    styles.cleanThumb,
                    { backgroundColor: i % 2 === 0 ? c.banner : c.bannerAccent },
                  ]}
                />
                <View style={styles.cleanCopy}>
                  <View style={[styles.bar, styles.barDark, { width: '76%' }]} />
                  <View style={[styles.barThin, { width: '90%' }]} />
                </View>
                <View style={[styles.bar, { width: 20, backgroundColor: c.accent }]} />
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {preset === 'editorial' ? (
        <View style={styles.fill}>
          <View style={[styles.tallHero, { backgroundColor: c.banner }]}>
            {floatingDots}
            <View style={styles.centerHeroBrand}>
              <View style={[styles.centerLogo, { backgroundColor: c.accent }]} />
              <View style={[styles.bar, { width: 48, backgroundColor: '#FFFFFF' }]} />
            </View>
          </View>
          <View style={[styles.risingSheet, { backgroundColor: c.wash }]}>
            {metaInline}
            {chips('accent')}
            <View style={[styles.bar, { width: '32%', backgroundColor: c.accent, marginTop: 4 }]} />
            {elevatedRows}
          </View>
        </View>
      ) : null}

      {preset === 'showcase' ? (
        <View style={styles.fill}>
          <View style={[styles.fullHero, { backgroundColor: c.banner }]}>{floatingDots}</View>
          <View style={[styles.pad, styles.seamWrap]}>
            <View style={[styles.seamLogo, { backgroundColor: c.accent }]} />
            <View style={[styles.bar, styles.barDark, styles.centerBar]} />
            {metaBoxed}
            {chips('accent')}
          </View>
          <View style={styles.pad}>
            <View
              style={[styles.bar, { width: '30%', backgroundColor: c.accent, marginBottom: 4 }]}
            />
            {elevatedRows}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  phone: {
    width: '100%',
    maxWidth: 168,
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    boxShadow: '0 8px 20px rgba(0, 0, 0, 0.22)',
  },
  pad: { paddingHorizontal: 7, paddingTop: 6, gap: 3 },
  floatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 5,
  },
  floatRight: { flexDirection: 'row', gap: 3 },
  floatDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.9)' },
  roundedHero: { height: 42, borderRadius: 8, overflow: 'hidden', justifyContent: 'space-between' },
  fullHero: { height: 40, overflow: 'hidden' },
  tallHero: { height: 64, overflow: 'hidden', justifyContent: 'space-between', paddingBottom: 12 },
  heroOrb: {
    position: 'absolute',
    right: -8,
    bottom: -8,
    width: 34,
    height: 34,
    borderRadius: 17,
    opacity: 0.45,
  },
  leftLogo: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    marginTop: -13,
    marginStart: 4,
  },
  cleanTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 7,
    paddingVertical: 5,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
  },
  cleanBrand: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  smallLogo: { width: 14, height: 14, borderRadius: 7 },
  cleanDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#EEF0F2' },
  centerHeroBrand: { alignItems: 'center', gap: 3 },
  centerLogo: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: '#FFFFFF' },
  risingSheet: {
    flex: 1,
    marginTop: -9,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingHorizontal: 7,
    paddingTop: 6,
    gap: 3,
  },
  seamWrap: { backgroundColor: '#FFFFFF', paddingBottom: 5 },
  seamLogo: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignSelf: 'center',
    marginTop: -18,
  },
  centerBar: { width: '56%', alignSelf: 'center', marginTop: 2, marginBottom: 3 },
  metaInline: {
    flexDirection: 'row',
    gap: 3,
    paddingVertical: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5E7EB',
  },
  metaCol: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2 },
  metaTextCol: { flex: 1, gap: 2 },
  metaDot: { width: 4, height: 4, borderRadius: 2 },
  metaBoxed: {
    flexDirection: 'row',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E2E4E8',
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  metaBoxCell: { flex: 1, alignItems: 'center', paddingVertical: 4, gap: 2 },
  metaBoxDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: '#E2E4E8' },
  chipRow: { flexDirection: 'row', gap: 3, paddingTop: 2 },
  chip: { height: 9, borderWidth: StyleSheet.hairlineWidth },
  bar: { height: 4, borderRadius: 2 },
  barDark: { backgroundColor: '#222222' },
  barThin: { height: 3, borderRadius: 1.5, backgroundColor: '#C9CDD4' },
  grid2: { flexDirection: 'row', gap: 5, marginTop: 2 },
  gridCard: {
    flex: 1,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5E7EB',
    overflow: 'hidden',
  },
  gridPhoto: { height: 30, width: '100%' },
  gridCardBody: { padding: 4, gap: 2.5 },
  cleanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    padding: 4,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5E7EB',
    marginBottom: 3,
  },
  cleanThumb: { width: 20, height: 20, borderRadius: 4 },
  cleanCopy: { flex: 1, gap: 2.5 },
  cardList: { gap: 4, marginTop: 2 },
  elevCard: {
    flexDirection: 'row',
    gap: 5,
    padding: 4,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5E7EB',
  },
  elevThumb: { width: 26, height: 26, borderRadius: 6 },
  elevCopy: { flex: 1, justifyContent: 'space-between', gap: 2 },
  elevFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  plusDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusText: { fontSize: 7, lineHeight: 8, color: '#222222' },
});
