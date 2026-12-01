import { describe, expect, it } from "vitest";
import { lightestDay, reminderDue, zonedNow } from "./dates";
import { buildCalendar } from "./ics";
import { libraryScripture } from "./library";
import type { AppState } from "./types";

describe("zonedNow", () => {
  it("reads the wall clock in another timezone", () => {
    // 2026-12-01 13:30 UTC is 08:30 in Toronto (EST, UTC-5), a Tuesday.
    const z = zonedNow("America/Toronto", new Date("2026-12-01T13:30:00Z"));
    expect(z).toEqual({ date: "2026-12-01", minutes: 8 * 60 + 30, weekday: 2 });
  });

  it("rolls the date over across midnight", () => {
    const z = zonedNow("Asia/Tokyo", new Date("2026-12-01T16:00:00Z"));
    expect(z.date).toBe("2026-12-02");
    expect(z.minutes).toBe(60);
  });
});

describe("reminderDue", () => {
  const base = { remindTime: "07:30", timezone: "America/Toronto", lastReminderDate: null };
  const at = (utc: string) => new Date(utc);

  it("is not due before the reminder time", () => {
    expect(reminderDue(base, at("2026-12-01T12:29:00Z")).due).toBe(false); // 07:29
  });
  it("is due at and just after the reminder time", () => {
    expect(reminderDue(base, at("2026-12-01T12:30:00Z")).due).toBe(true);
    expect(reminderDue(base, at("2026-12-01T12:34:00Z")).due).toBe(true);
  });
  it("is not due twice on the same day", () => {
    expect(reminderDue({ ...base, lastReminderDate: "2026-12-01" }, at("2026-12-01T12:35:00Z")).due).toBe(false);
  });
  it("skips a reminder that would be more than three hours late", () => {
    expect(reminderDue(base, at("2026-12-01T15:31:00Z")).due).toBe(false); // 10:31
  });
});

describe("lightestDay", () => {
  it("starts on Monday and fills the emptiest day", () => {
    expect(lightestDay([])).toBe(1);
    expect(lightestDay([[1], [2]])).toBe(3);
    expect(lightestDay([[1, 2, 3, 4, 5, 6], [0]])).toBe(1);
  });
});

describe("libraryScripture", () => {
  it("matches a topic from the request text", () => {
    const s = libraryScripture("Anxious about her exams", "Ana");
    expect(s.theme).toBe("anxiety");
    expect(s.verses[0].ref).toBe("Philippians 4:6-7");
    expect(s.prayer).toContain("Ana");
    expect(s.from).toBe("library");
  });
});

describe("buildCalendar", () => {
  const state: AppState = {
    settings: { remindTime: "07:30", timezone: "America/Toronto", minutes: 10, calendarToken: "t", lastReminderDate: null },
    people: [
      {
        id: "p1",
        name: "Dan, our pastor",
        relationship: "",
        days: [3, 1],
        createdAt: "2026-12-01T00:00:00Z",
        prayedDates: [],
        requests: [
          { id: "r1", personId: "p1", text: "Wisdom for the new building; patience", createdAt: "2026-12-01T00:00:00Z", answeredAt: null, answerNote: null, scripture: null },
        ],
      },
      { id: "p2", name: "Nobody-day", relationship: "", days: [], createdAt: "2026-12-01T00:00:00Z", prayedDates: [], requests: [] },
    ],
  };
  const ics = buildCalendar(state, "https://praybud.example", new Date("2026-12-01T00:00:00Z"));

  it("makes one weekly event per scheduled person", () => {
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics).toContain("RRULE:FREQ=WEEKLY;BYDAY=WE,MO");
    // Starts on the earliest of their days (Monday 5 Jan 2026) at the prayer time.
    expect(ics).toContain("DTSTART;TZID=America/Toronto:20260105T073000");
    expect(ics).toContain("DTEND;TZID=America/Toronto:20260105T074000");
  });

  it("escapes text and folds long lines", () => {
    expect(ics).toContain("SUMMARY:Pray for Dan\\, our pastor");
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
});
