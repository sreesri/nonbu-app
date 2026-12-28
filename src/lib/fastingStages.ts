/**
 * What the body is broadly doing at each point of a fast. The hours are commonly cited rough
 * averages, not measurements: they shift with the last meal, activity and the person.
 */
export type FastingStage = {
  /** Hours into the fast at which this stage begins. */
  fromHours: number;
  name: string;
  icon: string;
  description: string;
};

export const FASTING_STAGES: FastingStage[] = [
  {
    fromHours: 0,
    name: 'Digesting',
    icon: '🍽',
    description: 'Your body runs on energy from your last meal while blood sugar and insulin are up.',
  },
  {
    fromHours: 4,
    name: 'Blood sugar settling',
    icon: '📉',
    description: 'Insulin falls back to baseline and your body starts drawing on stored glycogen.',
  },
  {
    fromHours: 12,
    name: 'Fat burning',
    icon: '🔥',
    description: 'Glycogen stores run low, so your body shifts to burning more fat for fuel.',
  },
  {
    fromHours: 18,
    name: 'Ketosis',
    icon: '⚡',
    description: 'Your liver turns fat into ketones, an alternative fuel for your brain and muscles.',
  },
  {
    fromHours: 24,
    name: 'Autophagy',
    icon: '♻️',
    description: 'Cells step up recycling of worn-out parts. Evidence in people is still early.',
  },
  {
    fromHours: 48,
    name: 'Deep ketosis',
    icon: '🌊',
    description: 'Ketone levels keep rising. Fasts this long are best done with medical advice.',
  },
];

export const STAGES_DISCLAIMER = 'Timings are rough averages and vary from person to person.';

/** Index in {@link FASTING_STAGES} of the stage `hours` into a fast. */
export function stageIndexAt(hours: number): number {
  let index = 0;
  FASTING_STAGES.forEach((stage, i) => {
    if (hours >= stage.fromHours) index = i;
  });
  return index;
}

/** The stage `hours` into a fast, and the next one with the hours until it (null at the last). */
export function stageAt(hours: number): { stage: FastingStage; next: FastingStage | null; hoursToNext: number | null } {
  const index = stageIndexAt(hours);
  const next = FASTING_STAGES[index + 1] ?? null;
  return { stage: FASTING_STAGES[index], next, hoursToNext: next ? next.fromHours - hours : null };
}

/** Where the stages begin along a ring that fills over `targetHours`, as fractions of it. */
export function stageMarkers(targetHours: number): number[] {
  return FASTING_STAGES.filter((s) => s.fromHours > 0 && s.fromHours < targetHours).map((s) => s.fromHours / targetHours);
}
