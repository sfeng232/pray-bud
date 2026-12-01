// Date helpers shared by the browser and the server. All "dates" are local calendar dates (YYYY-MM-DD).

export const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const DAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** Display order: the week starts on Monday. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function isValidTimezone(tz: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** The wall-clock date, time and weekday right now in a timezone. */
export function zonedNow(timezone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  const minutes = Number(get("hour")) * 60 + Number(get("minute"));
  const weekday = DAY_SHORT.indexOf(get("weekday"));
  return { date, minutes, weekday };
}

export function localDateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function timeToMinutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Should the daily reminder go out now? True once the reminder time has passed today,
 * if none has been sent today and it isn't more than `graceMinutes` late
 * (so a scheduler outage doesn't fire a stale reminder in the evening).
 */
export function reminderDue(
  opts: { remindTime: string; timezone: string; lastReminderDate: string | null },
  now = new Date(),
  graceMinutes = 180,
) {
  const z = zonedNow(opts.timezone, now);
  const target = timeToMinutes(opts.remindTime);
  const late = z.minutes - target;
  return { due: late >= 0 && late <= graceMinutes && opts.lastReminderDate !== z.date, ...z };
}

/** People spread over the week: the day with the fewest people (Monday first on ties). */
export function lightestDay(dayLists: number[][]) {
  const load = [0, 0, 0, 0, 0, 0, 0];
  for (const days of dayLists) for (const d of days) load[d]++;
  return WEEK_ORDER.reduce((best, d) => (load[d] < load[best] ? d : best), WEEK_ORDER[0]);
}
