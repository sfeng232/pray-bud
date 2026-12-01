import { z } from "zod";
import { body, DateKey, handler, Id } from "@/lib/api";
import { getStore } from "@/lib/store";

type Ctx = { params: Promise<{ id: string }> };

// The browser sends its own local date so "today" matches what you see on screen.
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const personId = Id.parse((await ctx.params).id);
  const { date, prayed } = await body(req, z.object({ date: DateKey, prayed: z.boolean() }));
  await getStore().setPrayed(personId, date, prayed);
  return Response.json({ ok: true });
});
