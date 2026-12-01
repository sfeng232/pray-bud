import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { AppState, Person, PrayerRequest, PushSub, Settings } from "../types";
import { DEFAULT_SETTINGS, type PersonInput, type RequestPatch, type Store } from "./shared";

// Local-development store: everything in one JSON file under .data/.
// Not for production (Vercel's filesystem is read-only and not shared between servers).

type Db = {
  people: Omit<Person, "requests" | "prayedDates">[];
  requests: PrayerRequest[];
  prayed: { personId: string; date: string }[];
  settings: Settings | null;
  subs: PushSub[];
};

const FILE = path.join(process.cwd(), ".data", "db.json");

export class FileStore implements Store {
  private queue: Promise<unknown> = Promise.resolve();

  private async read(): Promise<Db> {
    try {
      return JSON.parse(await readFile(FILE, "utf8")) as Db;
    } catch {
      return { people: [], requests: [], prayed: [], settings: null, subs: [] };
    }
  }

  private async write(db: Db) {
    await mkdir(path.dirname(FILE), { recursive: true });
    const tmp = FILE + ".tmp";
    await writeFile(tmp, JSON.stringify(db, null, 2));
    await rename(tmp, FILE);
  }

  /** Serialises read-modify-write so concurrent requests don't lose updates. */
  private mutate<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
    const run = this.queue.then(async () => {
      const db = await this.read();
      const out = await fn(db);
      await this.write(db);
      return out;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  private assemble(db: Db, p: Db["people"][number]): Person {
    return {
      ...p,
      requests: db.requests
        .filter((r) => r.personId === p.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      prayedDates: db.prayed
        .filter((x) => x.personId === p.id)
        .map((x) => x.date)
        .sort()
        .reverse(),
    };
  }

  async getState(): Promise<AppState> {
    const db = await this.read();
    return {
      people: db.people.map((p) => this.assemble(db, p)),
      settings: await this.getSettings(),
    };
  }

  async getPerson(id: string) {
    const db = await this.read();
    const p = db.people.find((x) => x.id === id);
    return p ? this.assemble(db, p) : null;
  }

  createPerson(input: PersonInput) {
    return this.mutate((db) => {
      const p = { id: randomUUID(), createdAt: new Date().toISOString(), ...input };
      db.people.push(p);
      return { ...p, requests: [], prayedDates: [] };
    });
  }

  async updatePerson(id: string, patch: Partial<PersonInput>) {
    await this.mutate((db) => {
      const p = db.people.find((x) => x.id === id);
      if (p) Object.assign(p, patch);
    });
  }

  async deletePerson(id: string) {
    await this.mutate((db) => {
      db.people = db.people.filter((p) => p.id !== id);
      db.requests = db.requests.filter((r) => r.personId !== id);
      db.prayed = db.prayed.filter((x) => x.personId !== id);
    });
  }

  createRequest(personId: string, text: string) {
    return this.mutate((db) => {
      if (!db.people.some((p) => p.id === personId)) throw new Error("not_found");
      const r: PrayerRequest = {
        id: randomUUID(),
        personId,
        text,
        createdAt: new Date().toISOString(),
        answeredAt: null,
        answerNote: null,
        scripture: null,
      };
      db.requests.push(r);
      return r;
    });
  }

  async getRequest(id: string) {
    return (await this.read()).requests.find((r) => r.id === id) ?? null;
  }

  async updateRequest(id: string, patch: RequestPatch) {
    await this.mutate((db) => {
      const r = db.requests.find((x) => x.id === id);
      if (r) Object.assign(r, patch);
    });
  }

  async deleteRequest(id: string) {
    await this.mutate((db) => {
      db.requests = db.requests.filter((r) => r.id !== id);
    });
  }

  async setPrayed(personId: string, date: string, prayed: boolean) {
    await this.mutate((db) => {
      db.prayed = db.prayed.filter((x) => !(x.personId === personId && x.date === date));
      if (prayed) db.prayed.push({ personId, date });
    });
  }

  async getSettings(): Promise<Settings> {
    const db = await this.read();
    if (db.settings) return db.settings;
    return this.mutate((d) => {
      d.settings ??= { ...DEFAULT_SETTINGS, calendarToken: randomBytes(18).toString("base64url") };
      return d.settings;
    });
  }

  async updateSettings(patch: Partial<Settings>) {
    await this.getSettings();
    return this.mutate((db) => {
      db.settings = { ...db.settings!, ...patch };
      return db.settings;
    });
  }

  async listPushSubs() {
    return (await this.read()).subs;
  }

  async addPushSub(sub: PushSub) {
    await this.mutate((db) => {
      db.subs = [...db.subs.filter((s) => s.endpoint !== sub.endpoint), sub];
    });
  }

  async removePushSub(endpoint: string) {
    await this.mutate((db) => {
      db.subs = db.subs.filter((s) => s.endpoint !== endpoint);
    });
  }
}
