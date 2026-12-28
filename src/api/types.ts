export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export type TokenPair = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
};

export type Goals = {
  daily_calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  default_fast_hours: number;
  goal_weight_kg: number | null;
  /** Derived by the backend: 24 - default_fast_hours. Read-only. */
  eating_window_hours: number;
};

export type GoalsInput = Partial<Omit<Goals, 'eating_window_hours'>>;

export type User = {
  id: number;
  email: string;
  name: string | null;
  avatar_url: string | null;
  timezone: string;
  /** Null until the first-run setup has been completed. */
  onboarded_at: string | null;
  goals: Goals;
};

export type UserPatch = {
  name?: string;
  timezone?: string;
  goals?: GoalsInput;
};

export type SessionKind = 'fast' | 'eat';

/** A fasting or eating session; sessions alternate on a contiguous timeline. */
export type Session = {
  id: number;
  kind: SessionKind;
  started_at: string;
  ended_at: string | null;
  target_hours: number;
  notes: string | null;
};

export type SessionSwitch = {
  kind: SessionKind;
  at?: string;
  target_hours?: number;
};

/** The session the user is in at setup: when it started, or (eating only) when they plan to
 * start fasting — the eating window is then counted from the start of today. */
export type OnboardingSession =
  | { kind: SessionKind; started_at: string }
  | { kind: 'eat'; fast_at: string };

/** `timeline`: fasts and eating windows only; `all`: also meals, the library, body logs and goals. */
export type ResetScope = 'timeline' | 'all';

export type OnboardingInput = {
  timezone: string;
  goals: GoalsInput;
  current: OnboardingSession;
};

export type Totals = { calories: number; protein_g: number; carbs_g: number; fat_g: number; fiber_g: number };

/** Nutrition for one serving; any value may be unknown. */
export type Nutrition = { [K in keyof Totals]: number | null };

/** A dish in the user's library; `quantity` + `unit` describe one serving (e.g. 2 pc). */
export type Dish = Nutrition & {
  id: number;
  name: string;
  quantity: number | null;
  unit: string | null;
};

export type DishInput = Omit<Dish, 'id'>;

/** A library dish with how often and when it was last eaten, for suggestions. Optional because
 * caches saved before the server reported them don't have them. */
export type LibraryDish = Dish & { times_eaten?: number; last_eaten_at?: string | null };

/** A named combination of library dishes; its totals follow the dishes' current values. */
export type SavedMeal = {
  id: number;
  name: string;
  items: { dish: Dish; servings: number }[];
  totals: Totals;
};

export type SavedMealInput = {
  name: string;
  items: { dish_id: number; servings: number }[];
};

/** A dish as eaten in a logged meal: copied from the library, so later library edits don't change it. */
export type MealItem = Nutrition & {
  /** The library dish it was copied from, if any. */
  dish_id: number | null;
  name: string;
  quantity: number | null;
  unit: string | null;
  servings: number;
};

export type Meal = {
  id: number;
  eaten_at: string;
  name: string | null;
  meal_type: MealType;
  notes: string | null;
  /** Offered on the Meals tab and the widget to log again in one tap. Optional because caches saved before the server
   * reported it don't have it. */
  favourite?: boolean;
  items: MealItem[];
  /** Sum of the items' nutrition times their servings. Read-only. */
  totals: Totals;
};

export type MealInput = Omit<Meal, 'id' | 'totals'>;

/** Consecutive days, ending today or yesterday, on which a fast that reached its goal ended. */
export type Streak = { days: number };

export type DailySummary = {
  date: string;
  totals: Totals;
  goals: Goals;
  /** Meals logged that day. */
  entry_count: number;
  fasting_hours: number;
};

/** Weight (kg), body fat (%) and circumferences (cm); any of them may be unknown. */
export type BodyMeasurements = {
  weight_kg: number | null;
  body_fat_pct: number | null;
  waist_cm: number | null;
  hips_cm: number | null;
  chest_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
  neck_cm: number | null;
};

/** Measurements taken at one time; the server requires at least one of them. */
export type BodyLog = BodyMeasurements & {
  id: number;
  measured_at: string;
  notes: string | null;
};

export type BodyLogInput = Omit<BodyLog, 'id'>;
