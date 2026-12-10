import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { labelEvery, niceScale } from './chartMath';
import type { Bar } from './BarChart';

// Room on the left for the y-axis labels ("GH₵50k").
const AXIS = tokens.space[16] + tokens.space[2];
const CORNER = 8;

/** A bar with round top corners and a square foot, as an SVG path. */
function barPath(x: number, y: number, w: number, h: number): string {
  const c = Math.min(CORNER, w / 2, h);
  const foot = y + h;
  return `M${x} ${foot} V${y + c} Q${x} ${y} ${x + c} ${y} H${x + w - c} Q${x + w} ${y} ${x + w} ${y + c} V${foot} Z`;
}

/**
 * Columns over a y-axis with dashed grid lines (Sales overview, Clarke's picture, 8 Dec 2026).
 * Solid flat fills (no gradients, brand.md Rule 9): the picked bar is full colour and the others
 * sit softly behind it. Tap or hover a bar to pick it.
 */
export function ColumnChart({
  bars,
  picked,
  onPick,
  format,
  axis,
  summary,
  height = 260,
}: {
  bars: readonly Bar[];
  picked: number;
  onPick: (index: number) => void;
  format: (value: number) => string;
  /** Short labels for the y-axis, e.g. "GH₵10k". */
  axis: (value: number) => string;
  summary: string;
  height?: number;
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const { top, ticks } = niceScale(Math.max(0, ...bars.map((b) => b.value)));
  const plot = Math.max(0, width - AXIS);
  const slot = bars.length ? plot / bars.length : 0;
  const barW = Math.min(36, slot * 0.6);
  const y = (v: number) => tokens.space[2] + (1 - v / top) * (height - tokens.space[2]);
  const every = labelEvery(bars.length);
  const spoken = `${summary}. ${bars.map((b) => `${b.label}: ${format(b.value)}`).join(', ')}`;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={spoken} style={styles.wrap}>
      <View
        style={{ height }}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      >
        {width > 0 ? (
          <Svg width={width} height={height}>
            {ticks.map((tick) => (
              <Line
                key={tick}
                x1={AXIS}
                x2={width}
                y1={y(tick)}
                y2={y(tick)}
                stroke={theme.line}
                strokeWidth={1}
                strokeDasharray="4,4"
              />
            ))}
            {bars.map((bar, i) =>
              bar.value > 0 ? (
                <Path
                  key={`${bar.label}-${i}`}
                  d={barPath(
                    AXIS + i * slot + (slot - barW) / 2,
                    y(bar.value),
                    barW,
                    y(0) - y(bar.value),
                  )}
                  fill={theme.fill}
                  fillOpacity={i === picked ? 1 : 0.28}
                />
              ) : null,
            )}
          </Svg>
        ) : null}
        {ticks.map((tick) => (
          <Text
            key={tick}
            numberOfLines={1}
            style={[styles.tick, { top: y(tick) - 8, color: theme.meta }]}
          >
            {axis(tick)}
          </Text>
        ))}
        <View style={[StyleSheet.absoluteFill, styles.hits, { left: AXIS }]}>
          {bars.map((bar, i) => (
            <Pressable
              key={`${bar.label}-${i}`}
              onPress={() => onPick(i)}
              onHoverIn={() => onPick(i)}
              style={styles.hit}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          ))}
        </View>
      </View>
      <View style={[styles.labels, { marginLeft: AXIS }]}>
        {bars.map((bar, i) => (
          <Text
            key={`${bar.label}-${i}`}
            numberOfLines={1}
            style={[
              styles.label,
              i === picked
                ? { color: theme.text, fontFamily: fontFamily.strong }
                : { color: theme.meta },
            ]}
          >
            {i % every === 0 || i === picked ? bar.label : ''}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[2] },
  tick: {
    position: 'absolute',
    left: 0,
    width: AXIS - tokens.space[2],
    fontSize: 12,
    lineHeight: 16,
  },
  hits: { flexDirection: 'row' },
  hit: { flex: 1 },
  labels: { flexDirection: 'row' },
  label: { flex: 1, textAlign: 'center', fontSize: 12, lineHeight: 16 },
});
