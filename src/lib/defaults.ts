import type { DB, DayLog } from "./types";

/** First tracked day. Nothing before it can be logged. */
export const TRACKING_START = "2027-01-03";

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
      startDate: TRACKING_START,
    },
    days: {},
    checkins: [],
  };
}

export function emptyDay(date: string): DayLog {
  return { date, meals: {}, waterMl: 0 };
}
