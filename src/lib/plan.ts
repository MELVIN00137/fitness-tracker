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
  { key: "push", label: "Day 1 – Push", short: "Push", exercises: [
    { id: "incline_smith" }, { id: "db_shoulder_press" }, { id: "lateral_raise" },
    { id: "tricep_pushdown" }, { id: "pec_dec" }, { id: "skull_crusher" } ] },
  { key: "pull", label: "Day 2 – Pull", short: "Pull", exercises: [
    { id: "chest_supported_row" }, { id: "lat_pulldown" }, { id: "preacher_curl" },
    { id: "cable_pullover" }, { id: "hammer_curl" }, { id: "reverse_pec_dec" } ] },
  { key: "legs", label: "Day 3 – Legs", short: "Legs", exercises: [
    { id: "squat" }, { id: "rdl" }, { id: "leg_extension" }, { id: "leg_curl" },
    { id: "adductor" }, { id: "calf_raise" } ] },
  { key: "rest1", label: "Day 4 – Rest", short: "Rest", exercises: [] },
  { key: "upper", label: "Day 5 – Upper", short: "Upper", exercises: [
    { id: "incline_smith" }, { id: "lat_pulldown", variant: "Wide grip" }, { id: "pec_dec" },
    { id: "db_shoulder_press" }, { id: "lateral_raise" }, { id: "preacher_curl" }, { id: "tricep_pushdown" } ] },
  { key: "lower", label: "Day 6 – Lower", short: "Lower", exercises: [
    { id: "leg_curl" }, { id: "rdl" }, { id: "squat" }, { id: "leg_extension" },
    { id: "adductor" }, { id: "calf_raise" } ] },
  { key: "rest2", label: "Day 7 – Rest", short: "Rest", exercises: [] },
];

export const SCHEME = "3 sets × 8–12 reps close to failure, last set to failure";

/** Day 1 = Monday by default */
export function splitForDate(k: string): SplitDay {
  const [y, m, d] = k.split("-").map(Number);
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7;
  return SPLIT[dow];
}
export function splitByKey(key: string): SplitDay {
  return SPLIT.find((s) => s.key === key) ?? SPLIT[0];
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
