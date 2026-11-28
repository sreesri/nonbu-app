import { router } from 'expo-router';
import { format, startOfDay } from 'date-fns';
import { RefreshControl, Text, View } from 'react-native';

import { useCurrentSession, useDailySummary, useLatestMeal, useMe, useSessions, useStreak } from '@/api/hooks';
import type { DailySummary, Session } from '@/api/types';
import { AnimatedProgressBar } from '@/components/AnimatedProgressBar';
import { FastControls } from '@/components/FastControls';
import { LastMealClock, LastMealNote } from '@/components/LastMealClock';
import { useConfirmReset } from '@/components/StartOver';
import { TodayChecklist, type ChecklistItem } from '@/components/TodayChecklist';
import { TodayStrip } from '@/components/TodayStrip';
import { Body, Button, Card, ErrorText, Label, Loading, QueryFallback, Row, Screen, Title } from '@/components/ui';
import { lastMealInWindow, windowClosed } from '@/lib/fastClock';
import { formatDuration, formatHours, formatKcal, round, toDateKey } from '@/lib/format';
import { DEFAULT_FAST_HOURS } from '@/lib/goals';
import { spacing, useTheme } from '@/lib/theme';
import { useNow } from '@/lib/useNow';

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const shortDateTime = (ms: number) => format(ms, 'EEE h:mm a');

const MINUTE_MS = 60_000;
const HOUR_MS = 3600_000;
/** A timer running longer than this most likely means meals or fasts went unlogged. */
const STALE_TIMER_HOURS = 72;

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

/** The ticking countdown, kept apart from the rest of the screen so only it re-renders each second. */
function PhaseTimer({ session }: { session: Session }) {
  const t = useTheme();
  const now = useNow();
  const startMs = new Date(session.started_at).getTime();
  const hours = session.target_hours;
  const totalMs = hours * 3600_000;
  const endMs = startMs + totalMs;
  const remaining = endMs - now;
  const over = remaining <= 0;
  const isFast = session.kind === 'fast';
  return (
    <>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label muted>{isFast ? 'Fasting' : 'Eating window'}</Label>
        <Label muted>{Math.min(Math.floor(((now - startMs) / totalMs) * 100), 999)}%</Label>
      </Row>
      <View style={{ gap: spacing.xs }}>
        <Text
          style={{
            fontSize: 44,
            fontWeight: '700',
            color: over && !isFast ? t.danger : t.text,
            fontVariant: ['tabular-nums'],
          }}
        >
          {over ? '+' : ''}
          {formatDuration(Math.abs(remaining))}
        </Text>
        <Body muted>
          {isFast
            ? over
              ? `${hours}h goal reached 🎉`
              : `left of your ${hours}h fast`
            : over
              ? 'Eating window closed · time to fast'
              : `left of your ${hours}h eating window`}
        </Body>
      </View>
    </>
  );
}

function PhaseTimes({ session }: { session: Session }) {
  const startMs = new Date(session.started_at).getTime();
  const endMs = startMs + session.target_hours * 3600_000;
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Body muted style={{ fontSize: 13 }}>Started {shortDateTime(startMs)}</Body>
      <Body muted style={{ fontSize: 13 }}>
        {session.kind === 'fast' ? 'Eat again' : 'Closes'} {shortDateTime(endMs)}
      </Body>
    </Row>
  );
}

export default function HomeScreen() {
  const t = useTheme();
  // The rest of the screen only changes by the minute (e.g. today's date at midnight).
  const minute = useNow(MINUTE_MS);
  const today = toDateKey(new Date(minute));
  const me = useMe();
  const current = useCurrentSession();
  const todaySessions = useSessions(today, today);
  const summary = useDailySummary(today);
  const latestMeal = useLatestMeal();
  const streak = useStreak();

  const session = current.data;
  const s = summary.data;
  const firstName = me.data?.name?.split(' ')[0];
  const defaultTarget = me.data?.goals.default_fast_hours ?? DEFAULT_FAST_HOURS;
  const lastMealMs = lastMealInWindow(session, latestMeal.data);
  // Once the window has closed, the fast that matters is the one counting from the last meal.
  const fastingSinceMeal = session && lastMealMs !== null && windowClosed(session, minute);

  const { confirm: confirmReset } = useConfirmReset();
  const timerStartMs = fastingSinceMeal ? lastMealMs : session ? new Date(session.started_at).getTime() : null;
  const timerStale = timerStartMs !== null && minute - timerStartMs > STALE_TIMER_HOURS * HOUR_MS;

  const queries = [me, current, todaySessions, summary, latestMeal, streak];
  const refreshing = queries.some((q) => q.isRefetching);
  const refresh = () => queries.forEach((q) => q.refetch());

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      <Greeting firstName={firstName} now={minute} />

      <Card>
        {current.isPending ? (
          <Loading />
        ) : session ? (
          <>
            {fastingSinceMeal ? (
              <LastMealClock lastMealMs={lastMealMs} fastHours={defaultTarget} />
            ) : (
              <PhaseTimer session={session} />
            )}
            <TodayStrip
              sessions={todaySessions.data ?? []}
              current={session}
              fastHours={defaultTarget}
              now={minute}
            />
            {fastingSinceMeal ? null : <PhaseTimes session={session} />}
            {lastMealMs !== null && !fastingSinceMeal ? (
              <LastMealNote lastMealMs={lastMealMs} fastHours={defaultTarget} now={minute} />
            ) : null}
          </>
        ) : (
          <View style={{ gap: spacing.xs }}>
            <Label muted>Fasting</Label>
            <Body muted>No fasts yet. Start one to see your timer here.</Body>
          </View>
        )}
        {timerStale ? (
          <Row>
            <Body muted style={{ flex: 1, fontSize: 13 }}>
              Over {STALE_TIMER_HOURS}h? If you missed logging, start the timer afresh.
            </Body>
            <Button title="Reset timer" variant="secondary" onPress={() => confirmReset('timeline')} />
          </Row>
        ) : null}
        {current.isSuccess ? (
          <FastControls session={session} targetHours={defaultTarget} startFrom={lastMealMs} alwaysPickTime />
        ) : null}
      </Card>

      <Card>
        <Label muted>Calories today</Label>
        {s ? (
          (() => {
            const eaten = s.totals.calories;
            const goal = s.goals.daily_calories;
            const over = goal != null && eaten > goal;
            return (
              <>
                <Text style={{ color: t.text, fontVariant: ['tabular-nums'] }}>
                  <Text style={{ fontSize: 32, fontWeight: '700', color: over ? t.danger : t.text }}>
                    {formatKcal(eaten)}
                  </Text>
                  <Text style={{ fontSize: 18, color: t.textMuted }}>
                    {goal ? ` / ${formatKcal(goal)}` : ''} kcal
                  </Text>
                </Text>
                <AnimatedProgressBar progress={goal ? eaten / goal : 0} color={over ? t.progress.over : t.progress.fill} />
                <Body muted>
                  {goal == null
                    ? 'Set a daily calorie goal in Settings'
                    : over
                      ? `${formatKcal(eaten - goal)} kcal over target`
                      : `${formatKcal(goal - eaten)} kcal left`}
                </Body>
              </>
            );
          })()
        ) : (
          <QueryFallback error={summary.error} onRetry={() => summary.refetch()} />
        )}
        <Row>
          <Button
            title="View log"
            variant="secondary"
            onPress={() => router.navigate('/meals')}
            style={{ flex: 1 }}
          />
          <Button
            title="+ Log meal"
            onPress={() => router.push({ pathname: '/meal/new', params: { date: today } })}
            style={{ flex: 2 }}
          />
        </Row>
      </Card>

      <TodayChecklist
        items={checklist(s, fastGoalReachedToday(todaySessions.data ?? [], session, minute), defaultTarget)}
        streakDays={streak.data?.days}
      />

      <ErrorText error={me.error ?? current.error} />
    </Screen>
  );
}
