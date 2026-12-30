export type Exercise = { id: string; name: string; muscle: string; variants?: string[] };

export const EXERCISES: Record<string, Exercise> = {
  incline_smith: { id: "incline_smith", name: "Incline Smith Machine Press", muscle: "Chest" },
  db_shoulder_press: { id: "db_shoulder_press", name: "Dumbbell Shoulder Press", muscle: "Shoulders" },
  lateral_raise: { id: "lateral_raise", name: "Lateral Raises", muscle: "Shoulders", variants: ["Dumbbell", "Cable"] },
  tricep_pushdown: { id: "tricep_pushdown", name: "Straight Bar Triceps Pushdown", muscle: "Triceps" },
  pec_dec: { id: "pec_dec", name: "Pec Dec Fly", muscle: "Chest" },
  skull_crusher: { id: "skull_crusher", name: "Skull Crushers / Cable Overhead Press", muscle: "Triceps", variants: ["Skull crushers", "Cable overhead extension"] },
  chest_supported_row: { id: "chest_supported_row", name: "Chest Supported Row", muscle: "Back" },
  lat_pulldown: { id: "lat_pulldown", name: "Lat Pulldown", muscle: "Back", variants: ["Standard", "Wide grip"] },
  preacher_curl: { id: "preacher_curl", name: "Preacher Curl Machine", muscle: "Biceps" },
  cable_pullover: { id: "cable_pullover", name: "Cable Lat Pullovers", muscle: "Back" },
  hammer_curl: { id: "hammer_curl", name: "Dumbbell Hammer Curl", muscle: "Biceps" },
  reverse_pec_dec: { id: "reverse_pec_dec", name: "Reverse Pec Dec", muscle: "Rear Delts" },
  squat: { id: "squat", name: "Hack Squat / Smith Squat (quad focus)", muscle: "Quads", variants: ["Hack squat", "Smith machine squat"] },
  rdl: { id: "rdl", name: "RDL", muscle: "Hamstrings" },
  leg_extension: { id: "leg_extension", name: "Leg Extension", muscle: "Quads" },
  leg_curl: { id: "leg_curl", name: "Leg / Hamstring Curl", muscle: "Hamstrings" },
  adductor: { id: "adductor", name: "Adductor", muscle: "Adductors" },
  calf_raise: { id: "calf_raise", name: "Standing Calf Raises", muscle: "Calves" },
};

export type SplitDay = { key: string; label: string; short: string; exercises: { id: string; variant?: string }[] };

export const SPLIT: SplitDay[] = [
  { key: "push", label: "Push", short: "Push", exercises: [
    { id: "incline_smith" }, { id: "db_shoulder_press" }, { id: "lateral_raise" },
    { id: "tricep_pushdown" }, { id: "pec_dec" }, { id: "skull_crusher" } ] },
  { key: "pull", label: "Pull", short: "Pull", exercises: [
    { id: "chest_supported_row" }, { id: "lat_pulldown" }, { id: "preacher_curl" },
    { id: "cable_pullover" }, { id: "hammer_curl" }, { id: "reverse_pec_dec" } ] },
  { key: "legs", label: "Legs", short: "Legs", exercises: [
    { id: "squat" }, { id: "rdl" }, { id: "leg_extension" }, { id: "leg_curl" },
    { id: "adductor" }, { id: "calf_raise" } ] },
  { key: "rest", label: "Rest", short: "Rest", exercises: [] },
];

export const SCHEME = "3 sets × 8–12 reps close to failure, last set to failure";

/** Weekly routine, indexed by JS weekday (0 = Sunday). */
export const WEEK: Record<number, string> = { 0: "legs", 1: "rest", 2: "pull", 3: "push", 4: "legs", 5: "push", 6: "pull" };
export const WEEK_LABEL = "Mon Rest · Tue Pull · Wed Push · Thu Legs · Fri Push · Sat Pull · Sun Legs";

export function splitForDate(k: string): SplitDay {
  const [y, m, d] = k.split("-").map(Number);
  return splitByKey(WEEK[new Date(y, m - 1, d).getDay()]);
}
const LEGACY: Record<string, string> = { upper: "push", lower: "legs", rest1: "rest", rest2: "rest" };
export function splitByKey(key: string): SplitDay {
  const k = LEGACY[key] ?? key;
  return SPLIT.find((s) => s.key === k) ?? SPLIT[0];
}
export const isRest = (s: SplitDay) => s.exercises.length === 0;

/** Catalog entry for a logged exercise, or a generic entry for a custom one. */
export function exerciseInfo(log: { id: string; name?: string }): Exercise {
  return EXERCISES[log.id] ?? { id: log.id, name: log.name || prettyId(log.id), muscle: "Other" };
}
function prettyId(id: string) {
  return id.replace(/^custom_/, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 48) || "exercise";
