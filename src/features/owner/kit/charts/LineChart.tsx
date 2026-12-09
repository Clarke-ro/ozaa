import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { smoothPath } from './chartMath';
import type { Point } from './AreaChart';

// Room above the line for the bubble at the peak.
const ROOM = tokens.space[10];
const DOT = 5;

/**
 * A smooth line with no axes (Performance, Clarke's picture, 8 Dec 2026). A small bubble sits
 * over the highest point with its value, and the first and last labels are named underneath.
 * Screen readers get one sentence with every value.
 */
export function LineChart({
  points,
  format,
  summary,
  height = 150,
}: {
  points: readonly Point[];
  format: (value: number) => string;
  summary: string;
  height?: number;
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const max = Math.max(0, ...points.map((p) => p.value));
  const peak = points.findIndex((p) => p.value === max);
  const n = points.length;
  const x = (i: number) =>
    DOT + (n <= 1 ? (width - 2 * DOT) / 2 : (i / (n - 1)) * (width - 2 * DOT));
  const y = (v: number) => ROOM + (1 - (max > 0 ? v / max : 0)) * (height - ROOM - DOT);
  const xy = points.map((p, i) => ({ x: x(i), y: y(p.value) }));
  const top = xy[peak];
  const spoken = `${summary}. ${points.map((p) => `${p.label}: ${format(p.value)}`).join(', ')}`;
  const bubble = top && max > 0 ? format(max) : null;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={spoken} style={styles.wrap}>
      <View
        style={{ height }}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      >
        {width > 0 ? (
          <Svg width={width} height={height}>
            <Path
              d={smoothPath(xy)}
              stroke={theme.fill}
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
            />
            {top && max > 0 ? (
              <Circle
                cx={top.x}
                cy={top.y}
                r={DOT}
                fill={theme.surface}
                stroke={theme.fill}
                strokeWidth={3}
              />
            ) : null}
          </Svg>
        ) : null}
        {width > 0 && top && bubble ? (
          <View
            style={[
              styles.bubble,
              {
                backgroundColor: theme.text,
                top: top.y - ROOM + 2,
                // Keep the bubble inside the card at either end.
                left: Math.min(Math.max(0, top.x - 40), width - 80),
              },
            ]}
          >
            <Text numberOfLines={1} style={[styles.bubbleText, { color: theme.surface }]}>
              {bubble}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.labels}>
        <Text style={[styles.label, { color: theme.meta }]}>{points[0]?.label ?? ''}</Text>
        <Text style={[styles.label, { color: theme.meta }]}>
          {n > 1 ? points[n - 1]?.label : ''}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[2] },
  bubble: {
    position: 'absolute',
    width: 80,
    alignItems: 'center',
    paddingVertical: 4,
    borderRadius: tokens.owner.controls.radius,
  },
  bubbleText: { fontSize: 12, lineHeight: 16, fontFamily: fontFamily.strong },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { fontSize: 12, lineHeight: 16 },
});
