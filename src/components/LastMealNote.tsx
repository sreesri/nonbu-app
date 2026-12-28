import { nextMealAt } from '@/lib/fastClock';
import { formatWhen } from '@/lib/format';
import { Body } from './ui';

/** While the eating window is open: when the user could eat again if this meal is the last. */
export function LastMealNote({ lastMealMs, fastHours, now }: { lastMealMs: number; fastHours: number; now: number }) {
  return (
    <Body muted style={{ fontSize: 13 }}>
      Last meal {formatWhen(lastMealMs, now)} · if it’s your last, eat again at{' '}
      <Body style={{ fontSize: 13, fontWeight: '600' }}>{formatWhen(nextMealAt(lastMealMs, fastHours), now)}</Body>
    </Body>
  );
}
