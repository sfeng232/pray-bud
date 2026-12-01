export type Verse = { ref: string; text: string };
export type Quote = { text: string; author: string; source: string };

/** Scripture, a quote and a short prayer matched to one request. */
export type Scripture = {
  theme: string;
  verses: Verse[];
  quote: Quote | null;
  prayer: string;
  /** "claude" when generated for this request, "library" for the built-in fallback. */
  from: "claude" | "library";
};

export type PrayerRequest = {
  id: string;
  personId: string;
  text: string;
  createdAt: string; // ISO timestamp
  answeredAt: string | null; // YYYY-MM-DD
  answerNote: string | null;
  scripture: Scripture | null;
};

export type Person = {
  id: string;
  name: string;
  relationship: string;
  /** Days of the week to pray for them: 0 = Sunday … 6 = Saturday. */
  days: number[];
  createdAt: string;
  requests: PrayerRequest[];
  /** Local dates (YYYY-MM-DD) you marked them as prayed for, newest first. */
  prayedDates: string[];
};

export type Settings = {
  remindTime: string; // "HH:MM", 24h
  timezone: string; // IANA, e.g. "America/Toronto"
  minutes: number; // length of each calendar event
  calendarToken: string; // secret in the calendar-feed URL
  lastReminderDate: string | null; // local date of the last push sent
};

export type AppState = { people: Person[]; settings: Settings };

export type PushSub = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};
