import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { useSaveMeal, useSwitchSession } from '@/api/hooks';
import type { MealItem, Session } from '@/api/types';
import { formatHours, formatTime } from '@/lib/format';
import { guessMealType } from '@/lib/nutrition';
import { spacing } from '@/lib/theme';
import { DateTimeSheet } from './DateTimeSheet';
import { FastSummarySheet, type EndedFast } from './FastSummarySheet';
import { MealBuilder } from './MealBuilder';
import { Body, Button, Label, Row } from './ui';

/** The server requires a switch to be strictly after the current session's start. */
const MIN_SWITCH_GAP_MS = 60_000;

/** "Fasted 14h 25m · 16h goal 12:15 PM" for a session that would start at `startMs`. */
export function SessionPreview({
  isFast,
  startMs,
  targetHours,
  now,
}: {
  isFast: boolean;
  startMs: number;
  targetHours: number;
  now: number;
}) {
  const elapsedH = Math.max(now - startMs, 0) / 3600_000;
  const dueAt = new Date(startMs + targetHours * 3600_000).toISOString();
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Body muted>
        {isFast ? 'Fasted' : 'Eating'} <Body style={{ fontWeight: '600' }}>{formatHours(elapsedH)}</Body>
      </Body>
      <Body muted>
        {isFast ? `${formatHours(targetHours)} goal` : 'Closes'}{' '}
        <Body style={{ fontWeight: '600' }}>{formatTime(dueAt)}</Body>
      </Body>
    </Row>
  );
}

/**
 * Starting and ending the fast in one tap, shared by the fast controls and quick log: ending
 * before the goal asks first, and an ended fast is summed up in a sheet (render `summarySheet`).
 * `startFrom` (ms) starts the fast from an earlier time, e.g. the last meal, instead of now.
 */
export function useFastSwitch(session: Session | null | undefined, targetHours: number, startFrom?: number | null) {
  const switchSession = useSwitchSession();
  const [endedFast, setEndedFast] = useState<EndedFast | null>(null);
  const fasting = session?.kind === 'fast';
  const earliest = session ? new Date(session.started_at).getTime() + MIN_SWITCH_GAP_MS : -Infinity;
  const startAt = !fasting && startFrom != null ? new Date(Math.max(startFrom, earliest)) : null;

  const startFast = (at?: Date) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    switchSession.mutate({ kind: 'fast', target_hours: targetHours, at: at?.toISOString() });
  };

  const endFast = (at = new Date(), mealLogged = false) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    switchSession.mutate({ kind: 'eat', at: at.toISOString() });
    if (session) {
      const startMs = new Date(session.started_at).getTime();
      setEndedFast({ startMs, endMs: at.getTime(), targetHours: session.target_hours, mealLogged });
    }
  };

  const endNow = () => {
    if (!session) return;
    const elapsedH = (Date.now() - new Date(session.started_at).getTime()) / 3600_000;
    if (elapsedH < session.target_hours) {
      Alert.alert('End fast early?', `You're at ${formatHours(elapsedH)} of ${session.target_hours}h.`, [
        { text: 'Keep going', style: 'cancel' },
        { text: 'End fast', style: 'destructive', onPress: () => endFast() },
      ]);
    } else {
      endFast();
    }
  };

  const title = fasting
    ? 'End fast'
    : startAt
      ? `Start fast from ${formatTime(startAt.toISOString())}`
      : `Start ${formatHours(targetHours)} fast`;

  return {
    fasting,
    startAt,
    title,
    startFast,
    endFast,
    /** The one-tap action: end the fast (asking first if early), or start one. */
    toggle: fasting ? endNow : () => startFast(startAt ?? undefined),
    summarySheet: <FastSummarySheet fast={endedFast} onClose={() => setEndedFast(null)} />,
  };
}

/**
 * The one-tap start / end button for the current session, plus "Pick time" to start or end it
 * at an earlier time. The time picker also logs the meal that breaks the fast, or the last one
 * before it.
 */
export function FastControls({
  session,
  targetHours,
  startFrom,
}: {
  session: Session | null | undefined;
  targetHours: number;
  startFrom?: number | null;
}) {
  const saveMeal = useSaveMeal();
  const { fasting, startAt, title, startFast, endFast, toggle, summarySheet } = useFastSwitch(session, targetHours, startFrom);
  // When the picker was opened: its default and latest selectable time. Null while closed.
  const [pickerOpenedAt, setPickerOpenedAt] = useState<Date | null>(null);
  const [mealItems, setMealItems] = useState<MealItem[]>([]);

  const openPicker = () => {
    setMealItems([]);
    setPickerOpenedAt(new Date());
  };

  // The switch goes first: the server fits the fast to a meal logged after it starts or ends,
  // and a meal at the same instant as the switch leaves it alone.

  const logMeal = (at: Date) => {
    if (!mealItems.length) return;
    saveMeal.mutate({
      eaten_at: at.toISOString(),
      meal_type: guessMealType(at),
      name: null,
      notes: null,
      items: mealItems,
    });
  };
  return (
    <>
      <Row>
        <Button title={title} onPress={toggle} style={{ flex: 2 }} />
        <Button title="Pick time" variant="secondary" onPress={openPicker} style={{ flex: 1 }} />
      </Row>
      <DateTimeSheet
        visible={pickerOpenedAt !== null}
        title={fasting ? 'Fast ended' : 'Fast started'}
        subtitle={fasting ? 'When did you break your fast?' : 'When did you start fasting?'}
        value={startAt ?? pickerOpenedAt ?? new Date()}
        minimumDate={session ? new Date(new Date(session.started_at).getTime() + MIN_SWITCH_GAP_MS) : undefined}
        maximumDate={pickerOpenedAt ?? undefined}
        describe={(at) =>
          fasting && session ? (
            <SessionPreview
              isFast
              startMs={new Date(session.started_at).getTime()}
              targetHours={session.target_hours}
              now={at.getTime()}
            />
          ) : (
            <SessionPreview isFast startMs={at.getTime()} targetHours={targetHours} now={(pickerOpenedAt ?? at).getTime()} />
          )
        }
        onCancel={() => setPickerOpenedAt(null)}
        onSave={(at) => {
          setPickerOpenedAt(null);
          if (fasting) endFast(at, mealItems.length > 0);
          else startFast(at);
          logMeal(at);
        }}
      >
        <View style={{ gap: spacing.sm }}>
          <Label muted>{fasting ? 'Meal that breaks the fast' : 'Last meal before the fast'} (optional)</Label>
          <MealBuilder items={mealItems} onChange={setMealItems} />
        </View>
      </DateTimeSheet>
      {summarySheet}
    </>
  );
}
