import { createHash, timingSafeEqual } from "node:crypto";
import { buildCalendar } from "@/lib/ics";
import { getStore } from "@/lib/store";

type Ctx = { params: Promise<{ token: string }> };

// Public but unguessable: calendar apps can't log in, so the secret token in the URL is the key.
export async function GET(req: Request, ctx: Ctx) {
  const token = (await ctx.params).token.replace(/\.ics$/, "");
  const state = await getStore().getState();
  const h = (s: string) => createHash("sha256").update(s).digest();
  if (!timingSafeEqual(h(token), h(state.settings.calendarToken))) {
    return new Response("Not found", { status: 404 });
  }
  return new Response(buildCalendar(state, new URL(req.url).origin), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="praybud.ics"',
      "Cache-Control": "private, max-age=300",
    },
  });
}
