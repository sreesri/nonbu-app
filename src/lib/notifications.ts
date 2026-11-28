import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Session } from '@/api/types';
import { formatHours, formatTime } from './format';
import { nextMealAt } from './fastClock';

const CHANNEL_ID = 'fasting';
/** Every notification this module schedules starts with one of these. */
const PREFIXES = ['fast-goal-', 'eat-goal-', 'next-meal-'] as const;

type Planned = { identifier: string; date: number; content: Notifications.NotificationContentInput };

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Fasting goals',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

/** What should fire for the open session; `lastMealMs` is the eating window's last meal. */
function plan(session: Session | null | undefined, lastMealMs: number | null, fastHours: number): Planned[] {
  if (!session || session.ended_at) return [];
  const dueAt = new Date(session.started_at).getTime() + session.target_hours * 3600_000;
  if (session.kind === 'fast') {
    return [
      {
        identifier: `fast-goal-${session.id}`,
        date: dueAt,
        content: { title: 'Fasting goal reached 🎉', body: `You've completed your ${session.target_hours}h fast.` },
      },
    ];
  }
  const lastMeal = lastMealMs === null ? null : formatTime(new Date(lastMealMs).toISOString());
  const planned: Planned[] = [
    {
      identifier: `eat-goal-${session.id}`,
      date: dueAt,
      content: {
        title: 'Eating window closed',
        body: lastMeal
          ? `Your fast is counting from your last meal at ${lastMeal}.`
          : "Time to start your fast. Tap Start fast when you're ready.",
      },
    },
  ];
  if (lastMealMs !== null && lastMeal) {
    planned.push({
      // Keyed by the meal, so a later meal replaces it and moves the reminder along.
      identifier: `next-meal-${lastMealMs}`,
      date: nextMealAt(lastMealMs, fastHours),
      content: { title: 'You can eat again 🍽', body: `${formatHours(fastHours)} since your last meal at ${lastMeal}.` },
    });
  }
  return planned;
}

/**
 * Keep the local notifications in step with the open session: "goal reached" for a fast;
 * "window closed" and "you can eat again" (counted from the last meal) while eating. Local
 * notifications fire even when the app is closed and need no server.
 */
export async function syncSessionNotification(
  session: Session | null | undefined,
  lastMealMs: number | null,
  fastHours: number,
): Promise<void> {
  const wanted = plan(session, lastMealMs, fastHours).filter((p) => p.date > Date.now());
  const wantedIds = new Set(wanted.map((p) => p.identifier));
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => PREFIXES.some((p) => n.identifier.startsWith(p)) && !wantedIds.has(n.identifier))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  if (!wanted.length || !(await ensurePermission())) return;

  // Reschedule so edits to start time / target are picked up.
  for (const p of wanted) {
    await Notifications.cancelScheduledNotificationAsync(p.identifier);
    await Notifications.scheduleNotificationAsync({
      identifier: p.identifier,
      content: p.content,
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.date, channelId: CHANNEL_ID },
    });
  }
}
