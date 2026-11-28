import type { Meal, Session } from '@/api/types';
import { HOURS_PER_DAY } from './goals';

const HOUR_MS = 3600_000;

/**
 * Mirrors the backend's `fit_timeline_to_meal` (app/routers/sessions.py) so the cache shows
 * the outcome of logging a meal before the server has it. A fast broken before this share of
 * its target restarts from the meal; it's also the shortest gap recorded as a missed fast.
 */
const MIN_FAST_SHARE = 0.5;
/** How long a meal that is the only one in its eating window is taken to last. */
const MEAL_DURATION_MS = 30 * 60_000;

const ms = (iso: string) => Date.parse(iso);

/** The last meal of the open eating window (ms), from which the next fast counts. */
export function lastMealInWindow(session: Session | null | undefined, latest: Meal | null | undefined): number | null {
  if (session?.kind !== 'eat' || !latest) return null;
  const at = ms(latest.eaten_at);
  return at >= ms(session.started_at) ? at : null;
}

/** When the user can eat again, if the meal at `lastMealMs` stays their last. */
export function nextMealAt(lastMealMs: number, fastHours: number): number {
  return lastMealMs + fastHours * HOUR_MS;
}

/** True once the open eating window has run past its length. */
export function windowClosed(session: Pick<Session, 'kind' | 'started_at' | 'target_hours'>, now: number): boolean {
  return session.kind === 'eat' && now >= ms(session.started_at) + session.target_hours * HOUR_MS;
}

/**
 * The open session after a meal at `eatenAt`: a fast restarted from it or ended by it, or a
 * new eating window if it follows a long enough gap after the last one closed. `previousMeal`
 * is the latest meal before this one. Returns `current` when nothing changes.
 */
export function sessionAfterMeal({
  current,
  eatenAt,
  previousMeal,
  fastHours,
  newId,
}: {
  current: Session;
  eatenAt: string;
  previousMeal: Meal | null | undefined;
  fastHours: number;
  newId: number;
}): Session {
  const at = ms(eatenAt);
  const start = ms(current.started_at);
  if (at <= start || at > Date.now()) return current;
  const eatHours = Math.max(HOURS_PER_DAY - fastHours, 0);
  const openWindow: Session = { id: newId, kind: 'eat', started_at: eatenAt, ended_at: null, target_hours: eatHours, notes: null };

  if (current.kind === 'fast') {
    if (at - start < current.target_hours * MIN_FAST_SHARE * HOUR_MS) return { ...current, started_at: eatenAt };
    return openWindow;
  }

  const windowCloses = start + current.target_hours * HOUR_MS;
  if (at <= windowCloses) return current;
  const previous = previousMeal ? ms(previousMeal.eaten_at) : null;
  const lastInWindow = previous !== null && previous >= start && previous < at ? previous : null;
  const fastStart = Math.max(lastInWindow ?? windowCloses, start + MEAL_DURATION_MS);
  return at - fastStart >= fastHours * MIN_FAST_SHARE * HOUR_MS ? openWindow : current;
}
