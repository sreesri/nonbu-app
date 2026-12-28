import { Tabs } from 'expo-router';
import { useEffect } from 'react';
import { Text, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCurrentSession, useLatestMeal, useMe } from '@/api/hooks';
import { QuickLog } from '@/components/QuickLog';
import { lastMealInWindow } from '@/lib/fastClock';
import { DEFAULT_FAST_HOURS } from '@/lib/goals';
import { syncSessionNotification } from '@/lib/notifications';
import { spacing, useTheme } from '@/lib/theme';

/** Set explicitly so the quick-log button can sit just above it. */
const TAB_BAR_HEIGHT = 64;

const icon = (glyph: string) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Text style={{ color, fontSize: 22 }}>{glyph}</Text>;
  };

export default function TabsLayout() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const current = useCurrentSession();
  const latestMeal = useLatestMeal();
  const fastHours = useMe().data?.goals.default_fast_hours ?? DEFAULT_FAST_HOURS;
  const lastMealMs = lastMealInWindow(current.data, latestMeal.data);

  // Lives here rather than in one screen because a session can be switched from Today or quick log.
  // Best-effort: a missing permission or scheduling failure must not break the app.
  useEffect(() => {
    if (current.isSuccess) syncSessionNotification(current.data, lastMealMs, fastHours).catch(() => {});
  }, [current.isSuccess, current.data, lastMealMs, fastHours]);

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: t.tabBar.active,
          tabBarInactiveTintColor: t.tabBar.inactive,
          tabBarLabelStyle: { fontSize: 12, fontWeight: '700' },
          tabBarStyle: {
            backgroundColor: t.tabBar.bg,
            borderTopColor: t.tabBar.border,
            height: TAB_BAR_HEIGHT + insets.bottom,
            paddingTop: spacing.sm,
            paddingBottom: insets.bottom + spacing.sm,
          },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: icon('☀︎') }} />
        <Tabs.Screen name="meals" options={{ title: 'Meals', tabBarIcon: icon('🍽') }} />
        <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: icon('📈') }} />
        <Tabs.Screen name="settings" options={{ title: 'Me', tabBarIcon: icon('☺︎') }} />
      </Tabs>
      <QuickLog bottom={TAB_BAR_HEIGHT + insets.bottom + spacing.lg} />
    </View>
  );
}
