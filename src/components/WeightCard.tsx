import { useState } from 'react';
import { Text } from 'react-native';

import type { BodyLog } from '@/api/types';
import { changeSince, formatChange, formatMeasure, readings } from '@/lib/body';
import { useTheme } from '@/lib/theme';
import { GoalWeightField } from './GoalWeightField';
import { TrendChart } from './TrendChart';
import { Body, Card, Chip, Label, Row } from './ui';

const DAY_MS = 86_400_000;
/** Chart ranges in days; null is everything logged. */
const RANGES: { label: string; days: number | null }[] = [
  { label: '30d', days: 30 },
  { label: '90d', days: 90 },
  { label: '1y', days: 365 },
  { label: 'All', days: null },
];
const KG = 'kg';

/**
 * Latest weight, its change over a chosen range against the goal, and the trend chart. With
 * `editGoal`, the goal weight can be set here too.
 */
export function WeightCard({ logs, goal, editGoal = false }: { logs: BodyLog[]; goal: number | null; editGoal?: boolean }) {
  const t = useTheme();
  const [range, setRange] = useState(RANGES[0]);
  // The chart's window starts from when the screen was opened; fine for a range in days.
  const [openedAt] = useState(() => Date.now());
  const all = readings(logs, 'weight_kg');
  const since = range.days === null ? -Infinity : openedAt - range.days * DAY_MS;
  const shown = all.filter((p) => p.at >= since);
  const latest = all.at(-1);
  const change = changeSince(all, since);
  const toGo = latest && goal != null ? latest.value - goal : null;

  return (
    <Card tint="body">
      <Label>⚖️ Weight</Label>
      {latest ? (
        <>
          <Text style={{ fontSize: 32, fontWeight: '700', color: t.text, fontVariant: ['tabular-nums'] }}>
            {formatMeasure(latest.value, KG)}
          </Text>
          <Body muted>
            {change === null ? 'No change to show yet' : `${formatChange(change, KG)} in ${range.days === null ? 'total' : range.label}`}
            {toGo === null ? '' : Math.abs(toGo) < 0.05 ? ' · at your goal 🎉' : ` · ${formatMeasure(Math.abs(toGo), KG)} to goal`}
          </Body>
          <Row style={{ flexWrap: 'wrap' }}>
            {RANGES.map((r) => (
              <Chip key={r.label} label={r.label} selected={r === range} onPress={() => setRange(r)} />
            ))}
          </Row>
          <TrendChart points={shown} unit={KG} goal={goal} color={t.body} />
        </>
      ) : (
        <Body muted>No weight logged yet.</Body>
      )}
      {editGoal ? <GoalWeightField initial={goal} /> : null}
    </Card>
  );
}
