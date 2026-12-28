import { isSameDay } from 'date-fns';
import { useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';

import { useCurrentSession, useLatestMeal, useMe, useSessions, useUpdateSession } from '@/api/hooks';
import type { Session } from '@/api/types';
import { isUnsynced } from '@/api/writes';
import { DateTimeSheet } from '@/components/DateTimeSheet';
import { FastControls, SessionPreview } from '@/components/FastControls';
import { FastingStagesCard } from '@/components/FastingStages';
import { ProgressRing } from '@/components/ProgressRing';
import { Body, Button, Card, Chip, ErrorText, Label, Loading, Row, Screen, Title } from '@/components/ui';
import { lastMealInWindow } from '@/lib/fastClock';
import { stageAt, stageMarkers } from '@/lib/fastingStages';
import { formatDateTime, formatDuration, formatHours, formatTime, shiftDateKey, todayKey } from '@/lib/format';
import { DEFAULT_FAST_HOURS } from '@/lib/goals';
import { spacing, useTheme } from '@/lib/theme';
import { useNow } from '@/lib/useNow';

const TARGETS = [12, 14, 16, 18, 20, 24, 36];

/** The ticking ring, kept apart from the rest of the screen so only it re-renders each second. */
function SessionRing({ session }: { session: Session }) {
  const t = useTheme();
  const now = useNow();
  const isFast = session.kind === 'fast';
  const elapsed = now - new Date(session.started_at).getTime();
  const goalMs = session.target_hours * 3600_000;
  const done = elapsed >= goalMs;

  return (
    <ProgressRing
      progress={elapsed / goalMs}
      color={isFast ? t.fasting : t.eating}
      overColor={isFast ? t.eating : t.fasting}
      markers={isFast ? stageMarkers(session.target_hours) : []}
    >
      <Label muted>{isFast ? (done ? 'Goal reached' : 'Fasting') : done ? 'Window closed' : 'Eating window'}</Label>
      <Text style={{ fontSize: 40, fontWeight: '700', color: t.text, fontVariant: ['tabular-nums'] }}>
        {formatDuration(elapsed)}
      </Text>
      <Body muted>{done ? `+${formatDuration(elapsed - goalMs)}` : `${formatDuration(goalMs - elapsed)} left`}</Body>
      {isFast ? <StageName hours={elapsed / 3600_000} /> : null}
    </ProgressRing>
  );
}

function StageName({ hours }: { hours: number }) {
  const t = useTheme();
  const { stage } = stageAt(hours);
  return (
    <Text style={{ marginTop: spacing.xs, color: t.text, fontWeight: '600' }}>
      {stage.icon} {stage.name}
    </Text>
  );
}

function SessionTimer({ session }: { session: Session }) {
  const update = useUpdateSession();
  // When "Edit start" was opened: the latest selectable time. Null while closed.
  const [editOpenedAt, setEditOpenedAt] = useState<Date | null>(null);

  const isFast = session.kind === 'fast';
  const startedMs = new Date(session.started_at).getTime();
  const goalMs = session.target_hours * 3600_000;

  return (
    <View style={{ alignItems: 'center', gap: spacing.lg }}>
      <SessionRing session={session} />
      <View style={{ alignSelf: 'stretch', gap: spacing.xs }}>
        <Body muted>Started {formatDateTime(session.started_at)}</Body>
        <Body muted>
          {isFast ? 'Goal' : 'Closes'} {formatHours(session.target_hours)} ·{' '}
          {formatDateTime(new Date(startedMs + goalMs).toISOString())}
        </Body>
      </View>
      <Button
        title={isUnsynced(session) ? 'Syncing…' : 'Edit start'}
        variant="secondary"
        onPress={() => setEditOpenedAt(new Date())}
        disabled={isUnsynced(session)}
        style={{ alignSelf: 'stretch' }}
      />
      <DateTimeSheet
        visible={editOpenedAt !== null}
        title={isFast ? 'Fast started' : 'Eating started'}
        subtitle="Set it to when this actually began."
        value={new Date(session.started_at)}
        maximumDate={editOpenedAt ?? undefined}
        describe={(start) => (
          <SessionPreview isFast={isFast} startMs={start.getTime()} targetHours={session.target_hours} now={(editOpenedAt ?? start).getTime()} />
        )}
        onCancel={() => setEditOpenedAt(null)}
        onSave={(start) => {
          update.mutate({ id: session.id, started_at: start.toISOString() });
          setEditOpenedAt(null);
        }}
      />
    </View>
  );
}

export default function FastScreen() {
  const t = useTheme();
  const me = useMe();
  const current = useCurrentSession();
  const latestMeal = useLatestMeal();
  const today = todayKey();
  const recent = useSessions(shiftDateKey(today, -6), today, 'fast');

  const [target, setTarget] = useState<number | null>(null);

  const session = current.data;
  const fasting = session?.kind === 'fast';
  const selectedTarget = target ?? me.data?.goals.default_fast_hours ?? DEFAULT_FAST_HOURS;

  const refreshing = current.isRefetching || recent.isRefetching;
  const refresh = () => {
    current.refetch();
    recent.refetch();
  };

  const completed = recent.data?.filter((f): f is Session & { ended_at: string } => f.ended_at !== null) ?? [];

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      <Title>Fasting</Title>

      {current.isPending ? (
        <Loading />
      ) : (
        <Card style={{ gap: spacing.lg }}>
          {session ? <SessionTimer key={session.id} session={session} /> : null}
          {fasting ? null : (
            <View style={{ gap: spacing.sm }}>
              <Label muted>Target</Label>
              <Row style={{ flexWrap: 'wrap' }}>
                {TARGETS.map((h) => (
                  <Chip key={h} label={`${h}h`} selected={selectedTarget === h} onPress={() => setTarget(h)} />
                ))}
              </Row>
            </View>
          )}
          <FastControls
            session={session}
            targetHours={selectedTarget}
            startFrom={lastMealInWindow(session, latestMeal.data)}
          />
        </Card>
      )}

      <ErrorText error={current.error} />

      {fasting && session ? <FastingStagesCard startMs={new Date(session.started_at).getTime()} /> : null}

      <Card>
        <Label muted>Last 7 days</Label>
        {completed.length ? (
          completed.slice(0, 7).map((f) => {
            const hours = (new Date(f.ended_at).getTime() - new Date(f.started_at).getTime()) / 3600_000;
            const hit = hours >= f.target_hours;
            return (
              <Row key={f.id} style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Body>{formatDateTime(f.started_at)}</Body>
                  <Body muted style={{ fontSize: 13 }}>
                    to {isSameDay(new Date(f.started_at), new Date(f.ended_at)) ? formatTime(f.ended_at) : formatDateTime(f.ended_at)}
                  </Body>
                </View>
                <Body style={{ color: hit ? t.primary : t.textMuted, fontWeight: '600' }}>
                  {formatHours(hours)} {hit ? '✓' : ''}
                </Body>
              </Row>
            );
          })
        ) : (
          <Body muted>No completed fasts yet.</Body>
        )}
      </Card>
    </Screen>
  );
}
