import type { AppState, Person, PrayerRequest, PushSub, Scripture, Settings } from "../types";

export type PersonInput = { name: string; relationship: string; days: number[] };
export type RequestPatch = Partial<{
  text: string;
  answeredAt: string | null;
  answerNote: string | null;
  scripture: Scripture | null;
}>;

export interface Store {
  getState(): Promise<AppState>;
  getPerson(id: string): Promise<Person | null>;
  createPerson(input: PersonInput): Promise<Person>;
  updatePerson(id: string, patch: Partial<PersonInput>): Promise<void>;
  deletePerson(id: string): Promise<void>;
  createRequest(personId: string, text: string): Promise<PrayerRequest>;
  getRequest(id: string): Promise<PrayerRequest | null>;
  updateRequest(id: string, patch: RequestPatch): Promise<void>;
  deleteRequest(id: string): Promise<void>;
  setPrayed(personId: string, date: string, prayed: boolean): Promise<void>;
  getSettings(): Promise<Settings>;
  updateSettings(patch: Partial<Settings>): Promise<Settings>;
  listPushSubs(): Promise<PushSub[]>;
  addPushSub(sub: PushSub): Promise<void>;
  removePushSub(endpoint: string): Promise<void>;
}

export const DEFAULT_SETTINGS: Omit<Settings, "calendarToken"> = {
  remindTime: "07:30",
  timezone: "America/Toronto",
  minutes: 10,
  lastReminderDate: null,
};

