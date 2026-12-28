import { Text, View } from 'react-native';

import { FASTING_STAGES, STAGES_DISCLAIMER, stageIndexAt } from '@/lib/fastingStages';
import { radius, spacing, useTheme } from '@/lib/theme';
import { useNow } from '@/lib/useNow';
import { Body, Card, Label, Row } from './ui';

const MINUTE_MS = 60_000;
const HOUR_MS = 3600_000;

/** Every stage of a fast that started at `startMs`: those reached, the current one explained, and those ahead. */
export function FastingStagesCard({ startMs }: { startMs: number }) {
  const t = useTheme();
  const now = useNow(MINUTE_MS);
  const hours = Math.max(now - startMs, 0) / HOUR_MS;
  const current = stageIndexAt(hours);
  return (
    <Card tint="fasting">
      <Label>🧬 Fasting stages</Label>
      {FASTING_STAGES.map((stage, i) => {
        const reached = i < current;
        const active = i === current;
        return (
          <View
            key={stage.name}
            accessibilityLabel={`${stage.name}, from ${stage.fromHours} hours${active ? ', current stage' : reached ? ', reached' : ''}`}
            style={{
              gap: spacing.xs,
              padding: active ? spacing.md : 0,
              borderRadius: radius.md,
              backgroundColor: active ? t.surface : 'transparent',
            }}
          >
            <Row>
              <Text style={{ fontSize: 18, opacity: reached || active ? 1 : 0.5 }}>{stage.icon}</Text>
              <Body style={{ flex: 1, fontWeight: active ? '700' : '400', color: reached || active ? t.text : t.textMuted }}>
                {stage.name}
              </Body>
              <Body muted style={{ fontSize: 13 }}>
                {reached ? '✓ ' : ''}
                {stage.fromHours}h
              </Body>
            </Row>
            {active ? <Body muted style={{ fontSize: 14 }}>{stage.description}</Body> : null}
          </View>
        );
      })}
      <Body muted style={{ fontSize: 12 }}>
        {STAGES_DISCLAIMER}
      </Body>
    </Card>
  );
}
