import { api } from '@/api/client';
import type { Meal } from '@/api/types';
import { mealAgain, mealTitle } from '@/lib/nutrition';

/** `clickAction` of a favourite on the widget; its `clickActionData` is {@link FavouriteClick}. */
export const LOG_FAVOURITE_ACTION = 'LOG_FAVOURITE';

export type FavouriteClick = { mealId: number };

export function isFavouriteClick(data: Record<string, unknown> | undefined): data is FavouriteClick {
  return typeof data?.mealId === 'number';
}

/**
 * Logs the favourite meal again, now, straight to the server: the widget runs headless, without
 * the app's offline write queue. Returns the note to show on the widget.
 */
export async function logFavourite(mealId: number): Promise<string> {
  try {
    const meal = await api<Meal>(`/meals/${mealId}`);
    await api<Meal>('/meals', { method: 'POST', body: mealAgain(meal, new Date()) });
    return `Logged ${mealTitle(meal)} ✓`;
  } catch {
    // Offline, backend asleep, or the favourite was deleted since the widget last synced.
    return "Couldn't log it · open Nonbu";
  }
}
