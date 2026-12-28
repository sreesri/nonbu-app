import { Text } from 'react-native';

import { stageAt, stageMarkers } from '@/lib/fastingStages';
import { formatDuration } from '@/lib/format';
import { spacing, useTheme } from '@/lib/theme';
import { useNow } from '@/lib/useNow';
import { ProgressRing } from './ProgressRing';
import { Body } from './ui';

const HOUR_MS = 3600_000;
const RING_SIZE = 260;
const RING_STROKE = 20;

/**
 * Today's big timer: a ring filling towards the goal, the elapsed time, what's left and, while
 * fasting, the stage. `kind` is what is being timed: a fast (possibly counted from the last
 * meal, see `label`) or an eating window. Ticks on its own so only it re-renders each second.
 */
export function HeroRing({
  startMs,
  goalHours,
  kind,
  label,
}: {
  startMs: number;
  goalHours: number;
  kind: 'fast' | 'eat';
  /** Overrides the default "Fasting" / "Eating window" heading. */
  label?: string;
}) {
  const t = useTheme();
  const now = useNow();
  const isFast = kind === 'fast';
  const elapsed = Math.max(now - startMs, 0);
  const goalMs = goalHours * HOUR_MS;
  const done = elapsed >= goalMs;
  const heading = label ?? (isFast ? (done ? 'Goal reached 🎉' : 'Fasting') : done ? 'Window closed' : 'Eating window');

  return (
    <ProgressRing
      progress={elapsed / goalMs}
      size={RING_SIZE}
      stroke={RING_STROKE}
      color={isFast ? t.fasting : t.eating}
      overColor={isFast ? t.eating : t.fasting}
      markers={isFast ? stageMarkers(goalHours) : []}
    >
      <Body muted style={{ fontSize: 15 }}>{heading}</Body>
      <Text
        accessibilityRole="timer"
        style={{ fontSize: 46, fontWeight: '800', color: t.text, fontVariant: ['tabular-nums'], letterSpacing: -1 }}
      >
        {formatDuration(elapsed)}
      </Text>
      <Body muted style={{ fontSize: 14 }}>
        {done ? `+${formatDuration(elapsed - goalMs)} past goal` : `${formatDuration(goalMs - elapsed)} to go`}
      </Body>
      {isFast ? <StageBadge hours={elapsed / HOUR_MS} /> : null}
    </ProgressRing>
  );
}

function StageBadge({ hours }: { hours: number }) {
  const t = useTheme();
  const { stage } = stageAt(hours);
  return (
    <Text style={{ marginTop: spacing.sm, color: t.text, fontWeight: '700', fontSize: 15 }}>
      {stage.icon} {stage.name}
    </Text>
  );
}
