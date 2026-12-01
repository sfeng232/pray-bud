import "server-only";
import { randomBytes } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { AppState, Person, PrayerRequest, PushSub, Scripture, Settings } from "../types";
import { DEFAULT_SETTINGS, type PersonInput, type RequestPatch, type Store } from "./shared";

// Production store. Tables are defined in supabase/schema.sql.
// Uses the service-role key from the server only; row-level security blocks every other client.

type PersonRow = { id: string; name: string; relationship: string; days: number[]; created_at: string };
type RequestRow = {
  id: string;
  person_id: string;
  text: string;
  created_at: string;
  answered_at: string | null;
  answer_note: string | null;
  scripture: Scripture | null;
};
type SettingsRow = {
  remind_time: string;
  timezone: string;
  minutes: number;
  calendar_token: string;
  last_reminder_date: string | null;
};

const toRequest = (r: RequestRow): PrayerRequest => ({
  id: r.id,
  personId: r.person_id,
  text: r.text,
  createdAt: r.created_at,
  answeredAt: r.answered_at,
  answerNote: r.answer_note,
  scripture: r.scripture,
});

const toSettings = (s: SettingsRow): Settings => ({
  remindTime: s.remind_time,
  timezone: s.timezone,
  minutes: s.minutes,
  calendarToken: s.calendar_token,
  lastReminderDate: s.last_reminder_date,
});

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(`Supabase: ${res.error.message}`);
  return res.data;
}

export class SupabaseStore implements Store {
  private db: SupabaseClient;

  constructor(url: string, serviceKey: string) {
    // Accept the URL as copied from anywhere in the dashboard, e.g. ".../rest/v1/": the client wants the bare origin.
    this.db = createClient(new URL(url.trim()).origin, serviceKey.trim(), { auth: { persistSession: false } });
  }

  private assemble(p: PersonRow, reqs: RequestRow[], prayed: { person_id: string; date: string }[]): Person {
    return {
      id: p.id,
      name: p.name,
      relationship: p.relationship,
      days: p.days ?? [],
      createdAt: p.created_at,
      requests: reqs.filter((r) => r.person_id === p.id).map(toRequest),
      prayedDates: prayed.filter((x) => x.person_id === p.id).map((x) => x.date),
    };
  }

  async getState(): Promise<AppState> {
    const [people, reqs, prayed, settings] = await Promise.all([
      this.db.from("people").select("*").order("created_at"),
      this.db.from("requests").select("*").order("created_at", { ascending: false }),
      this.db.from("prayer_log").select("person_id,date").order("date", { ascending: false }),
      this.getSettings(),
    ]);
    const p = check(people) as PersonRow[];
    const r = check(reqs) as RequestRow[];
    const l = check(prayed) as { person_id: string; date: string }[];
    return { people: p.map((x) => this.assemble(x, r, l)), settings };
  }

  async getPerson(id: string) {
    const p = check(await this.db.from("people").select("*").eq("id", id).maybeSingle()) as PersonRow | null;
    if (!p) return null;
    const [reqs, prayed] = await Promise.all([
      this.db.from("requests").select("*").eq("person_id", id).order("created_at", { ascending: false }),
      this.db.from("prayer_log").select("person_id,date").eq("person_id", id).order("date", { ascending: false }),
    ]);
    return this.assemble(p, check(reqs) as RequestRow[], check(prayed) as { person_id: string; date: string }[]);
  }

  async createPerson(input: PersonInput) {
    const row = check(
      await this.db
        .from("people")
        .insert({ name: input.name, relationship: input.relationship, days: input.days })
        .select()
        .single(),
    ) as PersonRow;
    return this.assemble(row, [], []);
  }

  async updatePerson(id: string, patch: Partial<PersonInput>) {
    check(await this.db.from("people").update(patch).eq("id", id));
  }

  async deletePerson(id: string) {
    check(await this.db.from("people").delete().eq("id", id));
  }

  async createRequest(personId: string, text: string) {
    const row = check(
      await this.db.from("requests").insert({ person_id: personId, text }).select().single(),
    ) as RequestRow;
    return toRequest(row);
  }

  async getRequest(id: string) {
    const row = check(await this.db.from("requests").select("*").eq("id", id).maybeSingle()) as RequestRow | null;
    return row ? toRequest(row) : null;
  }

  async updateRequest(id: string, patch: RequestPatch) {
    const row: Partial<RequestRow> = {};
    if (patch.text !== undefined) row.text = patch.text;
    if (patch.answeredAt !== undefined) row.answered_at = patch.answeredAt;
    if (patch.answerNote !== undefined) row.answer_note = patch.answerNote;
    if (patch.scripture !== undefined) row.scripture = patch.scripture;
    check(await this.db.from("requests").update(row).eq("id", id));
  }

  async deleteRequest(id: string) {
    check(await this.db.from("requests").delete().eq("id", id));
  }

  async setPrayed(personId: string, date: string, prayed: boolean) {
    if (prayed) {
      check(await this.db.from("prayer_log").upsert({ person_id: personId, date }));
    } else {
      check(await this.db.from("prayer_log").delete().eq("person_id", personId).eq("date", date));
    }
  }

  async getSettings(): Promise<Settings> {
    const row = check(await this.db.from("settings").select("*").eq("id", 1).maybeSingle()) as SettingsRow | null;
    if (row) return toSettings(row);
    const created = check(
      await this.db
        .from("settings")
        .upsert(
          {
            id: 1,
            remind_time: DEFAULT_SETTINGS.remindTime,
            timezone: DEFAULT_SETTINGS.timezone,
            minutes: DEFAULT_SETTINGS.minutes,
            calendar_token: randomBytes(18).toString("base64url"),
          },
          { onConflict: "id", ignoreDuplicates: true },
        )
        .select(),
    ) as SettingsRow[];
    if (created[0]) return toSettings(created[0]);
    // Another request created it first.
    return toSettings(check(await this.db.from("settings").select("*").eq("id", 1).single()) as SettingsRow);
  }

  async updateSettings(patch: Partial<Settings>) {
    await this.getSettings();
    const row: Partial<SettingsRow> = {};
    if (patch.remindTime !== undefined) row.remind_time = patch.remindTime;
    if (patch.timezone !== undefined) row.timezone = patch.timezone;
    if (patch.minutes !== undefined) row.minutes = patch.minutes;
    if (patch.calendarToken !== undefined) row.calendar_token = patch.calendarToken;
    if (patch.lastReminderDate !== undefined) row.last_reminder_date = patch.lastReminderDate;
    const out = check(await this.db.from("settings").update(row).eq("id", 1).select().single()) as SettingsRow;
    return toSettings(out);
  }

  async listPushSubs() {
    const rows = check(await this.db.from("push_subscriptions").select("subscription")) as { subscription: PushSub }[];
    return rows.map((r) => r.subscription);
  }

  async addPushSub(sub: PushSub) {
    check(await this.db.from("push_subscriptions").upsert({ endpoint: sub.endpoint, subscription: sub }));
  }

  async removePushSub(endpoint: string) {
    check(await this.db.from("push_subscriptions").delete().eq("endpoint", endpoint));
  }
}
