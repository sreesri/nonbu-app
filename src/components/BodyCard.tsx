import { router } from 'expo-router';
import { Text } from 'react-native';

import { useBodyLogs } from '@/api/hooks';
import { changeSince, formatChange, formatMeasure, readings } from '@/lib/body';
import { formatWhen } from '@/lib/format';
import { useTheme } from '@/lib/theme';
import { Body, Button, Card, Label, QueryFallback, Row } from './ui';

const KG = 'kg';
const TREND_DAYS = 30;
const DAY_MS = 86_400_000;

/** Home's weight summary: the latest weigh-in, the change over the last month, and the way to goal. */
export function BodyCard({ goal, now }: { goal: number | null; now: number }) {
  const t = useTheme();
  const logs = useBodyLogs();
  const points = logs.data ? readings(logs.data, 'weight_kg') : [];
  const latest = points.at(-1);
  const change = changeSince(points, now - TREND_DAYS * DAY_MS);
  const toGo = latest && goal != null ? latest.value - goal : null;

  return (
    <Card tint="body">
      <Label>⚖️ Weight</Label>
      {!logs.data ? (
        <QueryFallback error={logs.error} onRetry={() => logs.refetch()} />
      ) : latest ? (
        <>
          <Text style={{ color: t.text, fontVariant: ['tabular-nums'] }}>
            <Text style={{ fontSize: 32, fontWeight: '700' }}>{formatMeasure(latest.value, KG)}</Text>
            {change === null ? null : (
              <Text style={{ fontSize: 16, color: t.textMuted }}>
                {'  '}
                {formatChange(change, KG)} in {TREND_DAYS}d
              </Text>
            )}
          </Text>
          <Body muted>
            Weighed {formatWhen(latest.at, now)}
            {toGo === null ? '' : ` · ${formatMeasure(Math.abs(toGo), KG)} ${toGo > 0 ? 'above' : 'below'} goal`}
          </Body>
        </>
      ) : (
        <Body muted>Log your weight to see how it changes alongside your fasts.</Body>
      )}
      <Row>
        <Button title="Details" variant="secondary" onPress={() => router.push('/body')} style={{ flex: 1 }} />
        <Button title="+ Log weight" onPress={() => router.push('/body/new')} style={{ flex: 2 }} />
      </Row>
    </Card>
  );
}
