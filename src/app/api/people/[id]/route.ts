import { z } from "zod";
import { body, Day, handler, HttpError, Id } from "@/lib/api";
import { getStore } from "@/lib/store";

type Ctx = { params: Promise<{ id: string }> };

const Patch = z.object({
  name: z.string().trim().min(1, "Add a name.").max(120).optional(),
  relationship: z.string().trim().max(120).optional(),
  days: z.array(Day).max(7).optional(),
});

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const id = Id.parse((await ctx.params).id);
  const patch = await body(req, Patch);
  if (patch.days) patch.days = [...new Set(patch.days)].sort();
  const store = getStore();
  if (!(await store.getPerson(id))) throw new HttpError(404, "That person was removed.");
  await store.updatePerson(id, patch);
  return Response.json(await store.getPerson(id));
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const id = Id.parse((await ctx.params).id);
  await getStore().deletePerson(id);
  return Response.json({ ok: true });
});
