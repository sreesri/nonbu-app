import { router } from 'expo-router';
import { format, startOfDay } from 'date-fns';
import { useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';

import { useCurrentSession, useDailySummary, useLatestMeal, useMe, useSessions, useStreak } from '@/api/hooks';
import type { DailySummary, Session } from '@/api/types';
import { AnimatedProgressBar } from '@/components/AnimatedProgressBar';
import { BodyCard } from '@/components/BodyCard';
import { EditStartButton } from '@/components/EditStartButton';
import { FastControls } from '@/components/FastControls';
import { FastingStagesCard } from '@/components/FastingStages';
import { HeroRing } from '@/components/HeroRing';
import { LastMealNote } from '@/components/LastMealNote';
import { TodayChecklist, type ChecklistItem } from '@/components/TodayChecklist';
import { TodayStrip } from '@/components/TodayStrip';
import { Body, Button, Card, Chip, ErrorText, Loading, QueryFallback, Row, Screen, Title } from '@/components/ui';
import { lastMealInWindow, windowClosed } from '@/lib/fastClock';
import { formatHours, formatKcal, round, toDateKey } from '@/lib/format';
import { DEFAULT_FAST_HOURS } from '@/lib/goals';
import { spacing, useTheme } from '@/lib/theme';
import { useNow } from '@/lib/useNow';

/** Fast lengths offered when starting one; the default from Settings is preselected. */
const TARGETS = [12, 14, 16, 18, 20, 24, 36];

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const shortDateTime = (ms: number) => format(ms, 'EEE h:mm a');

const MINUTE_MS = 60_000;
const HOUR_MS = 3600_000;

/** A fast reached its goal today: one that ended today, or the open one. */
function fastGoalReachedToday(sessions: Session[], current: Session | null | undefined, now: number): boolean {
  const dayStart = startOfDay(now).getTime();
  const reached = (s: Session, end: number) => end - new Date(s.started_at).getTime() >= s.target_hours * HOUR_MS;
  if (current?.kind === 'fast' && reached(current, now)) return true;
  return sessions.some((s) => {
    if (s.kind !== 'fast' || !s.ended_at) return false;
    const end = new Date(s.ended_at).getTime();
    return end >= dayStart && reached(s, end);
  });
}

function checklist(summary: DailySummary | undefined, fastDone: boolean, fastHours: number): ChecklistItem[] {
  const items: ChecklistItem[] = [
    { label: `Hit your ${formatHours(fastHours)} fast`, detail: fastDone ? 'Done' : 'Not yet', done: fastDone },
  ];
  if (!summary) return items;
  const { totals, goals, entry_count } = summary;
  items.push({ label: 'Log what you eat', detail: `${entry_count} logged`, done: entry_count > 0 });
  if (goals.protein_g) {
    items.push({
      label: 'Protein goal',
      detail: `${round(totals.protein_g)} / ${round(goals.protein_g)} g`,
      done: totals.protein_g >= goals.protein_g,
    });
  }
  if (goals.daily_calories) {
    items.push({
      label: 'Within calories',
      detail: `${formatKcal(totals.calories)} / ${formatKcal(goals.daily_calories)}`,
      done: entry_count > 0 && totals.calories <= goals.daily_calories,
    });
  }
  return items;
}

function Greeting({ firstName, now }: { firstName: string | undefined; now: number }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Title>
        {greeting(new Date(now).getHours())}
        {firstName ? `, ${firstName}` : ''}
      </Title>
      <Body muted>{format(now, 'EEEE, d MMMM')}</Body>
    </View>
  );
}

/** "Started Mon 8:10 PM · Eat again Tue 12:10 PM" under the ring. */
function PhaseTimes({ startMs, goalHours, isFast }: { startMs: number; goalHours: number; isFast: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between', alignSelf: 'stretch' }}>
      <View>
        <Body muted style={{ fontSize: 13 }}>Started</Body>
        <Body style={{ fontWeight: '600' }}>{shortDateTime(startMs)}</Body>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Body muted style={{ fontSize: 13 }}>{isFast ? `${formatHours(goalHours)} goal` : 'Window closes'}</Body>
        <Body style={{ fontWeight: '600' }}>{shortDateTime(startMs + goalHours * HOUR_MS)}</Body>
      </View>
    </Row>
  );
}

function TargetChips({ selected, onSelect }: { selected: number; onSelect: (hours: number) => void }) {
  return (
    <View style={{ gap: spacing.sm, alignSelf: 'stretch' }}>
      <Body muted style={{ fontSize: 13 }}>Next fast</Body>
      <Row style={{ flexWrap: 'wrap' }}>
        {TARGETS.map((h) => (
          <Chip key={h} label={`${h}h`} selected={selected === h} onPress={() => onSelect(h)} />
        ))}
      </Row>
    </View>
  );
}

function CaloriesCard({ summary, error, onRetry, today }: { summary: DailySummary | undefined; error: unknown; onRetry: () => void; today: string }) {
  const t = useTheme();
  if (!summary) {
    return (
      <Card tint="eating">
        <QueryFallback error={error} onRetry={onRetry} />
      </Card>
    );
  }
  const eaten = summary.totals.calories;
  const goal = summary.goals.daily_calories;
  const over = goal != null && eaten > goal;
  return (
    <Card tint="eating">
      <Row style={{ justifyContent: 'space-between' }}>
        <Body style={{ fontWeight: '700' }}>🍽 Food today</Body>
        <Body muted style={{ fontSize: 13 }}>{summary.entry_count} logged</Body>
      </Row>
      <Text style={{ color: t.text, fontVariant: ['tabular-nums'] }}>
        <Text style={{ fontSize: 34, fontWeight: '800', color: over ? t.danger : t.text }}>{formatKcal(eaten)}</Text>
        <Text style={{ fontSize: 17, color: t.textMuted }}>{goal ? ` / ${formatKcal(goal)}` : ''} kcal</Text>
      </Text>
      <AnimatedProgressBar progress={goal ? eaten / goal : 0} color={over ? t.progress.over : t.eating} />
      <Body muted>
        {goal == null
          ? 'Set a daily calorie goal in Me'
          : over
            ? `${formatKcal(eaten - goal)} kcal over target`
            : `${formatKcal(goal - eaten)} kcal left`}
      </Body>
      <Row>
        <Button title="View log" variant="secondary" onPress={() => router.navigate('/meals')} style={{ flex: 1 }} />
        <Button title="+ Log meal" onPress={() => router.push({ pathname: '/meal/new', params: { date: today } })} style={{ flex: 2 }} />
      </Row>
    </Card>
  );
}

export default function TodayScreen() {
  // The rest of the screen only changes by the minute (e.g. today's date at midnight).
  const minute = useNow(MINUTE_MS);
  const today = toDateKey(new Date(minute));
  const me = useMe();
  const current = useCurrentSession();
  const todaySessions = useSessions(today, today);
  const summary = useDailySummary(today);
  const latestMeal = useLatestMeal();
  const streak = useStreak();
  const [target, setTarget] = useState<number | null>(null);

  const session = current.data;
  const s = summary.data;
  const firstName = me.data?.name?.split(' ')[0];
  const defaultTarget = me.data?.goals.default_fast_hours ?? DEFAULT_FAST_HOURS;
  const nextTarget = target ?? defaultTarget;
  const lastMealMs = lastMealInWindow(session, latestMeal.data);
  // Once the window has closed, the fast that matters is the one counting from the last meal.
  const fastingSinceMeal = session && lastMealMs !== null && windowClosed(session, minute);
  const fasting = session?.kind === 'fast';
  const fastStartMs = fasting ? new Date(session.started_at).getTime() : fastingSinceMeal ? lastMealMs : null;

  const queries = [me, current, todaySessions, summary, latestMeal, streak];
  const refreshing = queries.some((q) => q.isRefetching);
  const refresh = () => queries.forEach((q) => q.refetch());

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      <Greeting firstName={firstName} now={minute} />

      <Card tint={fastStartMs !== null || !session ? 'fasting' : 'eating'} style={{ alignItems: 'center', gap: spacing.lg }}>
        {current.isPending ? (
          <Loading />
        ) : session ? (
          <>
            {fastingSinceMeal ? (
              <HeroRing startMs={lastMealMs} goalHours={defaultTarget} kind="fast" label="Fasting since last meal" />
            ) : (
              <HeroRing startMs={new Date(session.started_at).getTime()} goalHours={session.target_hours} kind={session.kind} />
            )}
            <PhaseTimes
              startMs={fastingSinceMeal ? lastMealMs : new Date(session.started_at).getTime()}
              goalHours={fastingSinceMeal ? defaultTarget : session.target_hours}
              isFast={fasting || Boolean(fastingSinceMeal)}
            />
            <View style={{ alignSelf: 'stretch' }}>
              <TodayStrip sessions={todaySessions.data ?? []} current={session} fastHours={defaultTarget} now={minute} />
            </View>
            {lastMealMs !== null && !fastingSinceMeal ? (
              <View style={{ alignSelf: 'stretch' }}>
                <LastMealNote lastMealMs={lastMealMs} fastHours={defaultTarget} now={minute} />
              </View>
            ) : null}
          </>
        ) : (
          <View style={{ alignSelf: 'stretch', gap: spacing.xs }}>
            <Body style={{ fontWeight: '700', fontSize: 20 }}>Ready when you are</Body>
            <Body muted>Start your first fast and the timer will appear here.</Body>
          </View>
        )}
        {current.isSuccess && !fasting ? <TargetChips selected={nextTarget} onSelect={setTarget} /> : null}
        {current.isSuccess ? (
          <View style={{ alignSelf: 'stretch', gap: spacing.sm }}>
            <FastControls session={session} targetHours={fasting ? session.target_hours : nextTarget} startFrom={lastMealMs} />
            {session && !fastingSinceMeal ? <EditStartButton key={session.id} session={session} /> : null}
          </View>
        ) : null}
      </Card>

      <TodayChecklist
        items={checklist(s, fastGoalReachedToday(todaySessions.data ?? [], session, minute), defaultTarget)}
        streakDays={streak.data?.days}
      />

      <CaloriesCard summary={s} error={summary.error} onRetry={() => summary.refetch()} today={today} />

      <BodyCard goal={me.data?.goals.goal_weight_kg ?? null} now={minute} />

      {fastStartMs !== null ? <FastingStagesCard startMs={fastStartMs} /> : null}

      <ErrorText error={me.error ?? current.error} />
    </Screen>
  );
}
