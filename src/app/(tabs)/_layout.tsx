import { Tabs } from 'expo-router';
import { useEffect } from 'react';
import { Text, type ColorValue } from 'react-native';

import { useCurrentSession, useLatestMeal, useMe } from '@/api/hooks';
import { lastMealInWindow } from '@/lib/fastClock';
import { DEFAULT_FAST_HOURS } from '@/lib/goals';
import { syncSessionNotification } from '@/lib/notifications';
import { useTheme } from '@/lib/theme';

const icon = (glyph: string) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Text style={{ color, fontSize: 20 }}>{glyph}</Text>;
  };

export default function TabsLayout() {
  const t = useTheme();
  const current = useCurrentSession();
  const latestMeal = useLatestMeal();
  const fastHours = useMe().data?.goals.default_fast_hours ?? DEFAULT_FAST_HOURS;
  const lastMealMs = lastMealInWindow(current.data, latestMeal.data);

  // Lives here rather than in one screen because a session can be switched from Home or Fast.
  // Best-effort: a missing permission or scheduling failure must not break the app.
  useEffect(() => {
    if (current.isSuccess) syncSessionNotification(current.data, lastMealMs, fastHours).catch(() => {});
  }, [current.isSuccess, current.data, lastMealMs, fastHours]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.tabBar.active,
        tabBarInactiveTintColor: t.tabBar.inactive,
        tabBarStyle: { backgroundColor: t.tabBar.bg, borderTopColor: t.tabBar.border },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('⌂') }} />
      <Tabs.Screen name="fast" options={{ title: 'Fast', tabBarIcon: icon('⏱') }} />
      <Tabs.Screen name="meals" options={{ title: 'Meals', tabBarIcon: icon('🍽') }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('📈') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon('⚙︎') }} />
    </Tabs>
  );
}
