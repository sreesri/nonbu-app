import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';

import { useBodyLogs, useMe } from '@/api/hooks';
import type { BodyLog } from '@/api/types';
import { isUnsynced } from '@/api/writes';
import { GoalWeightField } from '@/components/GoalWeightField';
import { TrendChart } from '@/components/TrendChart';
import { Body, Button, Card, Chip, ErrorText, Label, QueryFallback, Row, Screen } from '@/components/ui';
import { changeSince, describeLog, formatChange, formatMeasure, MEASUREMENTS, readings } from '@/lib/body';
import { formatDateTime } from '@/lib/format';
import { spacing, useTheme } from '@/lib/theme';

const DAY_MS = 86_400_000;
/** Chart ranges in days; null is everything logged. */
const RANGES: { label: string; days: number | null }[] = [
  { label: '30d', days: 30 },
  { label: '90d', days: 90 },
  { label: '1y', days: 365 },
  { label: 'All', days: null },
];
const KG = 'kg';

function WeightCard({ logs, goal }: { logs: BodyLog[]; goal: number | null }) {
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
    <Card>
      <Label muted>Weight</Label>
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
          <TrendChart points={shown} unit={KG} goal={goal} color={t.primary} />
        </>
      ) : (
        <Body muted>No weight logged yet.</Body>
      )}
      <GoalWeightField initial={goal} />
    </Card>
  );
}

/** Latest of each circumference and body fat, with the change since the first time it was measured. */
function MeasurementsCard({ logs }: { logs: BodyLog[] }) {
  const rows = MEASUREMENTS.filter((m) => m.key !== 'weight_kg').flatMap((m) => {
    const points = readings(logs, m.key);
    const latest = points.at(-1);
    return latest ? [{ ...m, latest: latest.value, change: changeSince(points) }] : [];
  });
  if (!rows.length) return null;
  return (
    <Card>
      <Label muted>Measurements</Label>
      {rows.map((row) => (
        <Row key={row.key} style={{ justifyContent: 'space-between' }}>
          <Body style={{ flex: 1 }}>{row.label}</Body>
          <Body style={{ fontWeight: '600' }}>{formatMeasure(row.latest, row.unit)}</Body>
          <Body muted style={{ minWidth: 96, textAlign: 'right', fontSize: 13 }}>
            {row.change === null ? '' : `${formatChange(row.change, row.unit)} since start`}
          </Body>
        </Row>
      ))}
    </Card>
  );
}

function EntryRow({ log }: { log: BodyLog }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Body style={{ fontWeight: '600' }}>
        {isUnsynced(log) ? 'Syncing… · ' : ''}
        {formatDateTime(log.measured_at)}
      </Body>
      <Body muted style={{ fontSize: 13 }}>{describeLog(log)}</Body>
      {log.notes ? <Body muted style={{ fontSize: 13 }}>{log.notes}</Body> : null}
    </View>
  );
}

export default function BodyScreen() {
  const logs = useBodyLogs();
  const me = useMe();
  const list = logs.data;

  return (
    <Screen safeTop={false} refreshControl={<RefreshControl refreshing={logs.isRefetching} onRefresh={() => logs.refetch()} />}>
      <Button title="+ Log weight or measurements" onPress={() => router.push('/body/new')} />
      {list ? (
        <>
          <ErrorText error={logs.error} />
          <WeightCard logs={list} goal={me.data?.goals.goal_weight_kg ?? null} />
          <MeasurementsCard logs={list} />
          <Card>
            <Label muted>History</Label>
            {list.length ? (
              list.map((log) =>
                // Entries logged offline can't be edited until the server has given them an id.
                isUnsynced(log) ? (
                  <EntryRow key={log.id} log={log} />
                ) : (
                  <Link key={log.id} href={{ pathname: '/body/[id]', params: { id: String(log.id) } }} asChild>
                    <Pressable accessibilityRole="button" accessibilityHint="Edit this entry">
                      <EntryRow log={log} />
                    </Pressable>
                  </Link>
                ),
              )
            ) : (
              <Body muted>Log your weight, and any measurements, to track how your body changes.</Body>
            )}
          </Card>
        </>
      ) : (
        <QueryFallback error={logs.error} onRetry={() => logs.refetch()} />
      )}
    </Screen>
  );
}
