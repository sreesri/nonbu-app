import { router } from 'expo-router';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStreak } from '@/api/hooks';
import { stageAt } from '@/lib/fastingStages';
import { formatHours, toDateKey } from '@/lib/format';
import { radius, spacing, useTheme } from '@/lib/theme';
import { Body, Button, Label, Row } from './ui';

const HOUR_MS = 3600_000;
const PERCENT = 100;

/** A fast that has just been ended, for the summary shown straight after. */
export type EndedFast = {
  startMs: number;
  endMs: number;
  targetHours: number;
  /** A meal was logged along with ending it, so the sheet needn't offer to log one. */
  mealLogged: boolean;
};

/** Bottom sheet after ending a fast: how long it ran against the goal, the stage it reached, and the streak. */
export function FastSummarySheet({ fast, onClose }: { fast: EndedFast | null; onClose: () => void }) {
  return (
    <Modal visible={fast !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      {fast ? <SummaryBody fast={fast} onClose={onClose} /> : null}
    </Modal>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, backgroundColor: t.background }}>
      <Label muted>{label}</Label>
      <Text style={{ fontSize: 18, fontWeight: '700', color: t.text }}>{value}</Text>
    </View>
  );
}

function SummaryBody({ fast, onClose }: { fast: EndedFast; onClose: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  // Refreshed from the server once the switch has synced, so it counts this fast.
  const streak = useStreak();
  const hours = Math.max(fast.endMs - fast.startMs, 0) / HOUR_MS;
  const reached = hours >= fast.targetHours;
  const { stage } = stageAt(hours);
  const streakDays = streak.data?.days;

  const logMeal = () => {
    onClose();
    router.push({ pathname: '/meal/new', params: { date: toDateKey(new Date(fast.endMs)) } });
  };

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={onClose}
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.sheet.scrim }}
      />
      <View
        accessibilityLiveRegion="polite"
        style={{
          backgroundColor: t.sheet.bg,
          borderTopLeftRadius: radius.lg,
          borderTopRightRadius: radius.lg,
          paddingHorizontal: spacing.xl,
          paddingTop: spacing.md,
          paddingBottom: insets.bottom + spacing.xl,
          gap: spacing.lg,
        }}
      >
        <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: t.sheet.handle }} />
        <View style={{ gap: spacing.xs }}>
          <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700', color: t.text }}>
            {reached ? 'Fast complete 🎉' : 'Fast ended'}
          </Text>
          <Body muted>
            {reached
              ? `You hit your ${formatHours(fast.targetHours)} goal.`
              : `${Math.floor((hours / fast.targetHours) * PERCENT)}% of your ${formatHours(fast.targetHours)} goal. Every fast counts.`}
          </Body>
        </View>

        <Text style={{ fontSize: 44, fontWeight: '700', color: reached ? t.primary : t.text, fontVariant: ['tabular-nums'] }}>
          {formatHours(hours)}
        </Text>

        <Row style={{ alignItems: 'stretch' }}>
          <Stat label="Reached" value={`${stage.icon} ${stage.name}`} />
          <Stat label="Streak" value={streakDays === undefined ? '–' : `${streakDays} ${streakDays === 1 ? 'day' : 'days'}`} />
        </Row>

        <Row>
          {fast.mealLogged ? null : <Button title="Log a meal" variant="secondary" onPress={logMeal} style={{ flex: 1 }} />}
          <Button title="Done" onPress={onClose} style={{ flex: 1 }} />
        </Row>
      </View>
    </View>
  );
}
