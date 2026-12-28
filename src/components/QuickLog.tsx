import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCurrentSession, useLatestMeal, useMe } from '@/api/hooks';
import { lastMealInWindow } from '@/lib/fastClock';
import { todayKey } from '@/lib/format';
import { DEFAULT_FAST_HOURS } from '@/lib/goals';
import { radius, spacing, useTheme } from '@/lib/theme';
import { useFastSwitch } from './FastControls';
import { FavouriteMeals } from './FavouriteMeals';
import { Body } from './ui';

const FAB_SIZE = 60;
const ACTION_ICON_SIZE = 26;

/**
 * The floating + button over the tabs, and the sheet it opens: start or end the fast, log a
 * meal or weight, or log a favourite again, each in one tap. `bottom` clears the tab bar.
 */
export function QuickLog({ bottom }: { bottom: number }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const current = useCurrentSession();
  const latestMeal = useLatestMeal();
  const me = useMe();
  const session = current.data;
  const fastHours = me.data?.goals.default_fast_hours ?? DEFAULT_FAST_HOURS;
  const fast = useFastSwitch(session, session?.kind === 'fast' ? session.target_hours : fastHours, lastMealInWindow(session, latestMeal.data));

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quick log"
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          position: 'absolute',
          right: spacing.lg,
          bottom,
          width: FAB_SIZE,
          height: FAB_SIZE,
          borderRadius: FAB_SIZE / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: t.fab.bg,
          boxShadow: `0 4px 14px ${t.fab.shadow}`,
          transform: [{ scale: pressed ? 0.94 : 1 }],
        })}
      >
        <Text style={{ color: t.fab.fg, fontSize: 32, fontWeight: '400', marginTop: -2 }}>+</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setOpen(false)}>
        {open ? (
          <QuickLogSheet
            fastTitle={current.isSuccess ? fast.title : null}
            onFast={() => {
              setOpen(false);
              fast.toggle();
            }}
            onClose={() => setOpen(false)}
          />
        ) : null}
      </Modal>
      {fast.summarySheet}
    </>
  );
}

function Action({ icon, title, subtitle, onPress }: { icon: string; title: string; subtitle: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minWidth: 0,
        gap: spacing.xs,
        padding: spacing.md,
        borderRadius: radius.md,
        backgroundColor: t.surfaceMuted,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Text style={{ fontSize: ACTION_ICON_SIZE }}>{icon}</Text>
      <Text numberOfLines={2} style={{ color: t.text, fontWeight: '700', fontSize: 15 }}>
        {title}
      </Text>
      <Body muted style={{ fontSize: 12 }}>
        {subtitle}
      </Body>
    </Pressable>
  );
}

function QuickLogSheet({
  fastTitle,
  onFast,
  onClose,
}: {
  /** The fast button's label, or null while the current session is still loading. */
  fastTitle: string | null;
  onFast: () => void;
  onClose: () => void;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const go = (href: Href) => {
    onClose();
    router.push(href);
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
        style={{
          backgroundColor: t.sheet.bg,
          borderTopLeftRadius: radius.lg,
          borderTopRightRadius: radius.lg,
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.md,
          paddingBottom: insets.bottom + spacing.xl,
          gap: spacing.lg,
        }}
      >
        <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: t.sheet.handle }} />
        <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '800', color: t.text }}>
          Quick log
        </Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {fastTitle ? <Action icon="⏱" title={fastTitle} subtitle="One tap" onPress={onFast} /> : null}
          <Action
            icon="🍽"
            title="Log meal"
            subtitle="From your library"
            onPress={() => go({ pathname: '/meal/new', params: { date: todayKey() } })}
          />
          <Action icon="⚖️" title="Log weight" subtitle="And measurements" onPress={() => go('/body/new')} />
        </View>
        <FavouriteMeals />
      </View>
    </View>
  );
}
