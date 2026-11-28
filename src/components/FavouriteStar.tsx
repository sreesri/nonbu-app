import * as Haptics from 'expo-haptics';
import { Pressable, Text } from 'react-native';

import { useSaveMeal } from '@/api/hooks';
import type { Meal } from '@/api/types';
import { isUnsynced } from '@/api/writes';
import { spacing, useTheme } from '@/lib/theme';

/** Star toggle for a logged meal; starred meals can be logged again from the widget in one tap. */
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
