import { Text, View } from 'react-native';

import { nextMealAt } from '@/lib/fastClock';
import { formatDuration, formatHours, formatWhen } from '@/lib/format';
import { spacing, useTheme } from '@/lib/theme';
import { useNow } from '@/lib/useNow';
import { AnimatedProgressBar } from './AnimatedProgressBar';
import { StageLine } from './FastingStages';
import { Body, Label, Row } from './ui';

const HOUR_MS = 3600_000;

/**
 * The fast counted from the last meal, for once the eating window has closed: how long until
 * the user can eat again. Ticks on its own so only it re-renders each second.
 */
export function LastMealClock({ lastMealMs, fastHours }: { lastMealMs: number; fastHours: number }) {
  const t = useTheme();
  const now = useNow();
  const eatAt = nextMealAt(lastMealMs, fastHours);
  const remaining = eatAt - now;
  const done = remaining <= 0;
  return (
    <>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label muted>Fasting since your last meal</Label>
        <Label muted>{Math.min(Math.floor(((now - lastMealMs) / (fastHours * HOUR_MS)) * 100), 999)}%</Label>
      </Row>
      <View style={{ gap: spacing.xs }}>
        <Text style={{ fontSize: 44, fontWeight: '700', color: t.text, fontVariant: ['tabular-nums'] }}>
          {done ? '+' : ''}
          {formatDuration(Math.abs(remaining))}
        </Text>
        <Body muted>
          {done
            ? `${formatHours(fastHours)} done · you can eat now 🎉`
            : `to go · eat again at ${formatWhen(eatAt, now)}`}
        </Body>
        <StageLine hours={(now - lastMealMs) / HOUR_MS} />
      </View>
      <AnimatedProgressBar progress={(now - lastMealMs) / (fastHours * HOUR_MS)} color={t.fasting} />
      <Body muted style={{ fontSize: 13 }}>
        Last meal {formatWhen(lastMealMs, now)}
      </Body>
    </>
  );
}

/** While the eating window is open: when the user could eat again if this meal is the last. */
export function LastMealNote({ lastMealMs, fastHours, now }: { lastMealMs: number; fastHours: number; now: number }) {
  return (
    <Body muted style={{ fontSize: 13 }}>
      Last meal {formatWhen(lastMealMs, now)} · if it’s your last, eat again at{' '}
      <Body style={{ fontSize: 13, fontWeight: '600' }}>{formatWhen(nextMealAt(lastMealMs, fastHours), now)}</Body>
    </Body>
  );
}
