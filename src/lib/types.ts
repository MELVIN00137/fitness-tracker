export type MealKey = "breakfast" | "lunch" | "dinner" | "snacks";
export const MEALS: { key: MealKey; label: string; time: string }[] = [
  { key: "breakfast", label: "Breakfast", time: "07:00 – 10:00" },
  { key: "lunch", label: "Lunch", time: "12:30 – 14:30" },
  { key: "dinner", label: "Dinner", time: "19:00 – 21:00" },
  { key: "snacks", label: "Snacks", time: "Any time" },
];

export type Meal = { kcal: number; protein: number; carbs: number; fat: number; note?: string };

export type SetEntry = { reps: number; weight: number };
export type ExerciseLog = { id: string; variant?: string; sets: SetEntry[] };
export type WorkoutLog = { dayKey: string; exercises: ExerciseLog[]; cardioMin?: number };

export type DayLog = {
  date: string; // YYYY-MM-DD
  meals: Partial<Record<MealKey, Meal>>;
  waterMl: number;
  weight?: number; // optional daily weigh-in (kg)
  sleepH?: number;
  steps?: number;
  mood?: number; // 1-5 energy
  workout?: WorkoutLog;
  notes?: string;
};

export type CheckIn = {
  date: string; // date of the check-in
  weight: number;
  waist?: number;
  chest?: number;
  arms?: number;
  photo?: string; // blob pathname
  note?: string;
};

export type Goal = "aggressive_cut" | "cut" | "maintain" | "bulk";
export type Sex = "male" | "female";

export type Profile = {
  name: string;
  sex: Sex;
  age: number;
  heightCm: number;
  startWeight: number;
  targetWeight: number;
  activity: number; // TDEE multiplier
  goal: Goal;
  startDate: string;
};

export type DB = {
  version: 1;
  profile: Profile;
  days: Record<string, DayLog>;
  checkins: CheckIn[];
};

export type DBPatch = {
  profile?: Profile;
  days?: Record<string, DayLog | null>;
  checkins?: CheckIn[];
};
