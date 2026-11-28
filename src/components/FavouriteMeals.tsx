import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { useFavouriteMeals, useSaveMeal } from '@/api/hooks';
import type { Meal } from '@/api/types';
import { isUnsynced } from '@/api/writes';
import { formatKcal, formatTime } from '@/lib/format';
import { guessMealType } from '@/lib/nutrition';
import { radius, spacing, useTheme } from '@/lib/theme';
import { Body, Card, Label, Row } from './ui';

const TILE_WIDTH = 140;

/** A meal's own name, or what was in it. */
export function mealTitle(meal: Pick<Meal, 'name' | 'items'>): string {
  return meal.name ?? meal.items.map((i) => i.name).join(', ');
}

/** Star toggle for a logged meal; starred meals can be logged again from Home in one tap. */
export function FavouriteStar({ meal }: { meal: Meal }) {
  const t = useTheme();
  const save = useSaveMeal();
  const on = meal.favourite ?? false;
  // A meal logged offline has no id the server knows yet.
  if (isUnsynced(meal)) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={on ? 'Remove from favourites' : 'Add to favourites'}
      accessibilityState={{ selected: on }}
      hitSlop={spacing.sm}
      onPress={() => {
        Haptics.selectionAsync();
        save.mutate({ id: meal.id, favourite: !on });
      }}
    >
      <Text style={{ fontSize: 22, color: on ? t.accent : t.textMuted }}>{on ? '★' : '☆'}</Text>
    </Pressable>
  );
}

/** Starred meals as tiles: a tap logs that meal again, now. */
export function FavouriteMeals() {
  const t = useTheme();
  const favourites = useFavouriteMeals();
  const save = useSaveMeal();
  const [logged, setLogged] = useState<{ title: string; at: string } | null>(null);

  const logAgain = (meal: Meal) => {
    const now = new Date();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    save.mutate({
      eaten_at: now.toISOString(),
      meal_type: guessMealType(now),
      name: meal.name,
      notes: null,
      favourite: false,
      // Meals cached before items carried their dish have no `dish_id`.
      items: meal.items.map((i) => ({ ...i, dish_id: i.dish_id ?? null })),
    });
    setLogged({ title: mealTitle(meal), at: now.toISOString() });
  };

  const list = favourites.data ?? [];
  return (
    <Card>
      <Label muted>Log a favourite</Label>
      {list.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {list.map((meal) => (
            <Pressable
              key={meal.id}
              accessibilityRole="button"
              accessibilityLabel={`Log ${mealTitle(meal)} now`}
              onPress={() => logAgain(meal)}
              style={({ pressed }) => ({
                width: TILE_WIDTH,
                padding: spacing.md,
                gap: spacing.xs,
                borderRadius: radius.md,
                backgroundColor: t.surfaceMuted,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text numberOfLines={2} style={{ color: t.text, fontWeight: '600', fontSize: 15 }}>
                {mealTitle(meal)}
              </Text>
              <Body muted style={{ fontSize: 13 }}>
                {formatKcal(meal.totals.calories)} kcal
              </Body>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <Body muted>Tap ☆ on a meal in your log to log it again here in one tap.</Body>
      )}
      {logged ? (
        <View accessibilityLiveRegion="polite">
          <Row>
            <Text style={{ color: t.primary, fontWeight: '600' }}>✓</Text>
            <Body muted style={{ flex: 1, fontSize: 13 }}>
              Logged {logged.title} at {formatTime(logged.at)}
            </Body>
          </Row>
        </View>
      ) : null}
    </Card>
  );
}
