import { libraryScripture } from "./library";
import type { AppState } from "./types";

// A subscribable iCalendar feed: one weekly repeating event per person on their prayer days.
// Calendar apps refresh subscribed feeds on their own, so edits in PrayBud show up there too.

const ICAL_DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

function esc(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Lines over 75 octets must be folded (RFC 5545 §3.1). */
function fold(line: string) {
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
    }
    cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function buildCalendar(state: AppState, appUrl: string, now = new Date()) {
  const { settings } = state;
  const [h, m] = settings.remindTime.split(":").map(Number);
  const endMin = h * 60 + m + settings.minutes;
  const hhmm = (mins: number) => `${String(Math.floor(mins / 60) % 24).padStart(2, "0")}${String(mins % 60).padStart(2, "0")}00`;
  // Start each series in the past on its first prayer day (4 Jan 2026 was a Sunday),
  // so DTSTART itself is one of the RRULE's days.
  const anchorFor = (days: number[]) => `202601${String(4 + Math.min(...days)).padStart(2, "0")}`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PrayBud//Prayer List//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:PrayBud",
    `X-WR-TIMEZONE:${settings.timezone}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H",
    "X-PUBLISHED-TTL:PT6H",
  ];

  for (const p of state.people) {
    if (!p.days.length) continue;
    const open = p.requests.filter((r) => !r.answeredAt);
    const first = open[0];
    const s = first ? (first.scripture ?? libraryScripture(first.text, p.name)) : libraryScripture("", p.name);
    const desc = [
      open.length ? "Requests:\n" + open.map((r) => "• " + r.text).join("\n") : "No open requests. Pray for them generally.",
      "",
      ...s.verses.map((v) => `"${v.text}" (${v.ref} ESV)`),
      "",
      `Open PrayBud: ${appUrl}`,
    ].join("\n");

    const anchor = anchorFor(p.days);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${p.id}@praybud`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;TZID=${settings.timezone}:${anchor}T${hhmm(h * 60 + m)}`,
      `DTEND;TZID=${settings.timezone}:${anchor}T${hhmm(Math.min(endMin, 23 * 60 + 59))}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${p.days.map((d) => ICAL_DAYS[d]).join(",")}`,
      `SUMMARY:${esc("Pray for " + p.name)}`,
      `DESCRIPTION:${esc(desc)}`,
      `URL:${appUrl}`,
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc("Pray for " + p.name)}`,
      "TRIGGER:PT0M",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
