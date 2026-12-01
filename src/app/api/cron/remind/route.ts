import { createHash, timingSafeEqual } from "node:crypto";
import { reminderDue } from "@/lib/dates";
import { pushToAll } from "@/lib/push";
import { getStore } from "@/lib/store";

// Called every few minutes by a scheduler (Supabase pg_cron, see supabase/schema.sql).
// Sends one notification a day, once your reminder time has passed, naming today's people.

function authorised(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(req.headers.get("authorization") ?? ""), h(`Bearer ${secret}`));
}

async function run(req: Request) {
  if (!authorised(req)) return Response.json({ error: "unauthorised" }, { status: 401 });
  const store = getStore();
  const { people, settings } = await store.getState();
  const due = reminderDue(settings);
  if (!due.due) return Response.json({ notified: false, reason: "not due", localDate: due.date });

  // Claim today before sending so overlapping runs can't both notify.
  await store.updateSettings({ lastReminderDate: due.date });
  const names = people.filter((p) => p.days.includes(due.weekday)).map((p) => p.name);
  const body = names.length
    ? `Today: ${names.length > 4 ? `${names.slice(0, 4).join(", ")} and ${names.length - 4} more` : names.join(", ")}`
    : "No one is scheduled today. Pray for anyone on your heart.";
  const result = await pushToAll(store, { title: "Time to pray", body, url: "/", tag: "daily" });
  return Response.json({ notified: true, ...result, localDate: due.date });
}

export const GET = run;
export const POST = run;
