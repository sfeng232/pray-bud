import { randomBytes } from "node:crypto";
import { z } from "zod";
import { body, handler } from "@/lib/api";
import { isValidTimezone } from "@/lib/dates";
import { getStore } from "@/lib/store";

const Patch = z.object({
  remindTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Pick a time like 07:30.").optional(),
  timezone: z.string().refine(isValidTimezone, "Unknown timezone.").optional(),
  minutes: z.number().int().min(5).max(60).optional(),
  resetCalendarLink: z.boolean().optional(),
});

export const PATCH = handler(async (req: Request) => {
  const { resetCalendarLink, ...patch } = await body(req, Patch);
  const store = getStore();
  const current = await store.getSettings();
  // Moving the time or zone shouldn't block today's reminder if it hasn't gone out yet.
  const moved =
    (patch.remindTime && patch.remindTime !== current.remindTime) ||
    (patch.timezone && patch.timezone !== current.timezone);
  const settings = await store.updateSettings({
    ...patch,
    ...(moved ? { lastReminderDate: null } : {}),
    ...(resetCalendarLink ? { calendarToken: randomBytes(18).toString("base64url") } : {}),
  });
  return Response.json(settings);
});
