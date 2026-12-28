import { format } from 'date-fns';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { formatMeasure, type Reading } from '@/lib/body';
import { spacing, useTheme } from '@/lib/theme';
import { Body, Row } from './ui';

const HEIGHT = 140;
/** Room for the dots at the edges, so they aren't clipped. */
const PAD = 6;
const LINE_WIDTH = 2.5;
const DOT_RADIUS = 3.5;
const GOAL_DASH = '4 4';
/** Past this many readings the dots crowd the line, so only the last one is drawn. */
const MAX_DOTS = 30;

/**
 * Readings (oldest first) as a line over time, scaled to their range and the goal's, with the
 * goal as a dashed line. Shows nothing until there are two readings.
 */
export function TrendChart({ points, unit, goal, color }: { points: Reading[]; unit: string; goal?: number | null; color: string }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);

  if (points.length < 2) {
    return <Body muted style={{ fontSize: 13 }}>Log at least two entries to see the trend.</Body>;
  }

  const values = points.map((p) => p.value);
  const min = Math.min(...values, goal ?? Infinity);
  const max = Math.max(...values, goal ?? -Infinity);
  // A flat line still needs a range to scale to.
  const span = max - min || 1;
  const first = points[0].at;
  const duration = points[points.length - 1].at - first || 1;
  const x = (at: number) => PAD + ((at - first) / duration) * (width - 2 * PAD);
  const y = (value: number) => PAD + (1 - (value - min) / span) * (HEIGHT - 2 * PAD);
  const last = points[points.length - 1];
  const dots = points.length > MAX_DOTS ? [last] : points;

  return (
    <View style={{ gap: spacing.xs }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Body muted style={{ fontSize: 12 }}>{formatMeasure(max, unit)}</Body>
        {goal != null ? <Body muted style={{ fontSize: 12 }}>Goal {formatMeasure(goal, unit)} (dashed)</Body> : null}
      </Row>
      <View
        style={{ height: HEIGHT }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityLabel={`Trend from ${formatMeasure(points[0].value, unit)} to ${formatMeasure(last.value, unit)}`}
      >
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            {goal != null ? (
              <Line x1={0} x2={width} y1={y(goal)} y2={y(goal)} stroke={t.chart.goalLine} strokeWidth={1} strokeDasharray={GOAL_DASH} />
            ) : null}
            <Polyline
              points={points.map((p) => `${x(p.at)},${y(p.value)}`).join(' ')}
              fill="none"
              stroke={color}
              strokeWidth={LINE_WIDTH}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {dots.map((p, i) => (
              // Two readings can share a time, so the index keeps keys unique.
              <Circle key={i} cx={x(p.at)} cy={y(p.value)} r={DOT_RADIUS} fill={color} />
            ))}
          </Svg>
        ) : null}
      </View>
      <Body muted style={{ fontSize: 12 }}>{formatMeasure(min, unit)}</Body>
      <Row style={{ justifyContent: 'space-between' }}>
        <Body muted style={{ fontSize: 12 }}>{format(first, 'd MMM')}</Body>
        <Body muted style={{ fontSize: 12 }}>{format(last.at, 'd MMM')}</Body>
      </Row>
    </View>
  );
}
