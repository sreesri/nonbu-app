import { format } from 'date-fns';

import type { OnboardingSession, SessionKind } from '@/api/types';
import { HOURS_PER_DAY } from './goals';

const HOUR_MS = 3600_000;
/** The dial moves in steps of this many hours (15 minutes). */
export const WINDOW_STEP_HOURS = 0.25;
export const DEFAULT_WINDOW_START_HOUR = 10;

export const wrapHour = (h: number) => ((h % HOURS_PER_DAY) + HOURS_PER_DAY) % HOURS_PER_DAY;
export const snapHour = (h: number) => wrapHour(Math.round(h / WINDOW_STEP_HOURS) * WINDOW_STEP_HOURS);

/** The clock time `hour` hours (0–24, fractional) after local midnight, on the day of `day`. */
function atHour(day: Date, hour: number): Date {
  const d = new Date(day);
  d.setHours(0, 0, 0, 0);
  d.setMinutes(Math.round(hour * 60));
  return d;
}

/** "10:00 AM" for an hour of the day. */
export function formatHourOfDay(hour: number): string {
  return format(atHour(new Date(), wrapHour(hour)), 'h:mm a');
}

export type WindowPhase = { kind: SessionKind; startedAt: Date; totalHours: number; leftMs: number };

/**
 * Where `now` falls in a daily eating window that opens at `startHour` and lasts `eatHours`:
 * eating since the window opened, or fasting since it last closed.
 */
export function phaseAt(startHour: number, eatHours: number, now: Date): WindowPhase {
  let opened = atHour(now, startHour);
  if (opened > now) opened = atHour(new Date(now.getTime() - HOURS_PER_DAY * HOUR_MS), startHour);
  const closes = opened.getTime() + eatHours * HOUR_MS;
  if (now.getTime() < closes) {
    return { kind: 'eat', startedAt: opened, totalHours: eatHours, leftMs: closes - now.getTime() };
  }
  const fastHours = HOURS_PER_DAY - eatHours;
  return {
    kind: 'fast',
    startedAt: new Date(closes),
    totalHours: fastHours,
    leftMs: closes + fastHours * HOUR_MS - now.getTime(),
  };
}

export function onboardingSession(phase: WindowPhase): OnboardingSession {
  return { kind: phase.kind, started_at: phase.startedAt.toISOString() };
}
