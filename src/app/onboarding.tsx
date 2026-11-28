import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { useCompleteOnboarding, useMe } from '@/api/hooks';
import { deviceTimezone } from '@/auth/AuthProvider';
import { EatingWindowDial } from '@/components/EatingWindowDial';
import { FastingScheduleEditor } from '@/components/FastingScheduleEditor';
import { GoalFields } from '@/components/GoalFields';
import { Body, Button, Card, ErrorText, Label, Row, Screen, Title } from '@/components/ui';
import { DEFAULT_WINDOW_START_HOUR, formatHourOfDay, onboardingSession, phaseAt } from '@/lib/eatingWindow';
import { formatHours, formatWhen } from '@/lib/format';
import { DEFAULT_FAST_HOURS, HOURS_PER_DAY, goalDrafts, parseGoalDrafts } from '@/lib/goals';
import { spacing } from '@/lib/theme';
import { useNow } from '@/lib/useNow';

const STEPS = ['Your schedule', 'Your eating window', 'Daily goals'] as const;
/** The dial's largest size; smaller screens get one that fits inside the card. */
const MAX_DIAL_SIZE = 300;
/** Screen padding plus card padding, on both sides. */
const DIAL_INSET = 2 * (spacing.lg + spacing.lg);

export default function OnboardingScreen() {
  const now = useNow(60_000);
  const complete = useCompleteOnboarding();
  // Set after "Reset fasting timer", which keeps the goals; defaults for a new account.
  const goals = useMe().data?.goals;
  const [step, setStep] = useState(0);
  const [fastHours, setFastHours] = useState(goals?.default_fast_hours ?? DEFAULT_FAST_HOURS);
  const [windowStart, setWindowStart] = useState(DEFAULT_WINDOW_START_HOUR);
  const { width } = useWindowDimensions();
  const [drafts, setDrafts] = useState(() => goalDrafts(goals));

  const eatHours = HOURS_PER_DAY - fastHours;
  const phase = phaseAt(windowStart, eatHours, new Date(now));
  const isLast = step === STEPS.length - 1;

  const finish = (withGoals: boolean) =>
    complete.mutate({
      timezone: deviceTimezone(),
      goals: { default_fast_hours: fastHours, ...(withGoals ? parseGoalDrafts(drafts) : {}) },
      // Worked out at the moment of finishing, so it can't be a minute stale.
      current: onboardingSession(phaseAt(windowStart, eatHours, new Date())),
    });

  return (
    // The dial is dragged; a scrolling screen would take the gesture from it.
    <Screen scroll={step !== 1}>
      <View style={{ gap: spacing.xs }}>
        <Label muted>
          Step {step + 1} of {STEPS.length}
        </Label>
        <Title>{STEPS[step]}</Title>
      </View>

      {step === 0 ? (
        <Card>
          <Body muted>How many hours a day do you fast? The rest is your eating window.</Body>
          <FastingScheduleEditor fastHours={fastHours} onChange={setFastHours} />
        </Card>
      ) : null}

      {step === 1 ? (
        <Card>
          <Body muted>Drag the dial to when you like to eat. The app works out where you are right now.</Body>
          <EatingWindowDial
            startHour={windowStart}
            eatHours={eatHours}
            now={now}
            size={Math.min(width - DIAL_INSET, MAX_DIAL_SIZE)}
            onChange={setWindowStart}
          />
          <View style={{ alignItems: 'center', gap: spacing.xs }}>
            <Title>
              {formatHourOfDay(windowStart)} – {formatHourOfDay(windowStart + eatHours)}
            </Title>
            <Body muted>
              {formatHours(eatHours)} eating · {formatHours(fastHours)} fasting
            </Body>
          </View>
          <Body muted>
            {phase.kind === 'eat' ? "You're in your eating window" : "You're fasting"}, since{' '}
            {formatWhen(phase.startedAt.getTime(), now)}. After this, each fast counts from your last meal.
          </Body>
        </Card>
      ) : null}

      {step === 2 ? (
        <Card>
          <Body muted>Optional. You can change these any time in Settings.</Body>
          <GoalFields drafts={drafts} onChange={(key, value) => setDrafts((d) => ({ ...d, [key]: value }))} />
        </Card>
      ) : null}

      <ErrorText error={complete.error} />

      <Row>
        {step > 0 ? (
          <Button title="Back" variant="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }} />
        ) : null}
        <Button
          title={isLast ? 'Finish' : 'Next'}
          onPress={isLast ? () => finish(true) : () => setStep(step + 1)}
          loading={isLast && complete.isPending}
          style={{ flex: 2 }}
        />
      </Row>
      {isLast ? (
        <Button title="Skip goals for now" variant="secondary" onPress={() => finish(false)} disabled={complete.isPending} />
      ) : null}
    </Screen>
  );
}
