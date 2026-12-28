import type { BodyLog, BodyMeasurements } from '@/api/types';

export type Measurement = keyof BodyMeasurements;

// Mirror the backend's bounds (app/schemas.py): values must be above 0 and below these.
export const MAX_WEIGHT_KG = 500;
const MAX_BODY_CM = 300;
const MAX_BODY_FAT_PCT = 100;

/** Every measurement, in the order forms and lists show them. `max` is exclusive. */
export const MEASUREMENTS: { key: Measurement; label: string; unit: string; max: number }[] = [
  { key: 'weight_kg', label: 'Weight', unit: 'kg', max: MAX_WEIGHT_KG },
  { key: 'body_fat_pct', label: 'Body fat', unit: '%', max: MAX_BODY_FAT_PCT },
  { key: 'waist_cm', label: 'Waist', unit: 'cm', max: MAX_BODY_CM },
  { key: 'hips_cm', label: 'Hips', unit: 'cm', max: MAX_BODY_CM },
  { key: 'chest_cm', label: 'Chest', unit: 'cm', max: MAX_BODY_CM },
  { key: 'arm_cm', label: 'Arm', unit: 'cm', max: MAX_BODY_CM },
  { key: 'thigh_cm', label: 'Thigh', unit: 'cm', max: MAX_BODY_CM },
  { key: 'neck_cm', label: 'Neck', unit: 'cm', max: MAX_BODY_CM },
];

/** A typed value the server would accept: above 0 and below the measurement's max. */
export function inRange(value: number, max: number): boolean {
  return value > 0 && value < max;
}

const MEASURE_DECIMALS = 1;
/** Changes smaller than this read as no change. */
const CHANGE_EPSILON = 0.05;

/** A measurement's value at one time. */
export type Reading = { value: number; at: number };

/** Oldest-first readings of one measurement, from logs in any order. */
export function readings(logs: BodyLog[], key: Measurement): Reading[] {
  return logs
    .flatMap((log) => {
      const value = log[key];
      return value == null ? [] : [{ value, at: Date.parse(log.measured_at) }];
    })
    .sort((a, b) => a.at - b.at);
}

/** Latest minus the first reading at or after `sinceMs` (all of them without it); null with fewer than two. */
export function changeSince(points: Reading[], sinceMs = -Infinity): number | null {
  const inRange = points.filter((p) => p.at >= sinceMs);
  if (inRange.length < 2) return null;
  return inRange[inRange.length - 1].value - inRange[0].value;
}

/** "82.4 kg", "18 %". */
export function formatMeasure(value: number, unit: string): string {
  return `${Number(value.toFixed(MEASURE_DECIMALS))} ${unit}`;
}

/** "−1.2 kg", "+0.5 cm", "No change". */
export function formatChange(delta: number, unit: string): string {
  if (Math.abs(delta) < CHANGE_EPSILON) return 'No change';
  return `${delta > 0 ? '+' : '−'}${formatMeasure(Math.abs(delta), unit)}`;
}

/** "Weight 82.4 kg · Waist 91 cm" for the measurements a log has. */
export function describeLog(log: BodyLog): string {
  return MEASUREMENTS.flatMap(({ key, label, unit }) => {
    const value = log[key];
    return value == null ? [] : [`${label} ${formatMeasure(value, unit)}`];
  }).join(' · ');
}
