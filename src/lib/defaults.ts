import type { DB, DayLog } from "./types";

export function defaultDB(): DB {
  return {
    version: 1,
    profile: {
      name: "",
      sex: "male",
      age: 23,
      heightCm: 171,
      startWeight: 66,
      targetWeight: 63,
      activity: 1.55,
      goal: "cut",
      startDate: new Date().toISOString().slice(0, 10),
    },
    days: {},
    checkins: [],
  };
}

export function emptyDay(date: string): DayLog {
  return { date, meals: {}, waterMl: 0 };
}
