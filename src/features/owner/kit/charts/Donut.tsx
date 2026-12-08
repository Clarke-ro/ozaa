import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';

export type DonutPart = { value: number; color: string };

/**
 * A ring split into coloured parts (design canvas: share of order value, returning guests), with a
 * figure and a small caption in the middle. Parts run clockwise from twelve o'clock.
 */
export function Donut({
  parts,
  size,
  stroke,
  figure,
  caption,
  label,
  gap = 0,
}: {
  parts: readonly DonutPart[];
  size: number;
  stroke: number;
  figure: string;
  caption: string;
  /** What the ring shows, read by screen readers. */
  label: string;
  /**
   * Space between parts. With a gap, each part is its own piece with round ends, as in
   * Clarke's picture (8 Dec 2026); without one the ring is solid.
   */
  gap?: number;
}) {
  const theme = useTheme();
  const radius = (size - stroke) / 2;
  const around = 2 * Math.PI * radius;
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  let start = 0;
  return (
    <View style={{ width: size, height: size }} accessible accessibilityLabel={label}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={gap > 0 ? 'transparent' : theme.wash}
          strokeWidth={stroke}
          fill="none"
        />
        {total > 0
          ? parts.map((p, i) => {
              const length = (p.value / total) * around;
              // Round ends reach half the stroke past each end, so take that off as well.
              const trim = gap > 0 ? gap + stroke : 0;
              const shown = Math.max(0.01, length - trim);
              const arc = (
                <Circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  stroke={p.color}
                  strokeWidth={stroke}
                  fill="none"
                  strokeDasharray={`${shown} ${around}`}
                  strokeDashoffset={-(start + trim / 2)}
                  strokeLinecap={gap > 0 ? 'round' : 'butt'}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
              );
              start += length;
              return arc;
            })
          : null}
      </Svg>
      <View style={styles.centre}>
        <Text style={styles.figure}>{figure}</Text>
        <Text style={[styles.caption, { color: theme.meta }]}>{caption}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centre: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  figure: { fontSize: 20, lineHeight: 26, fontFamily: fontFamily.strong },
  caption: { fontSize: 12, lineHeight: 16 },
});
