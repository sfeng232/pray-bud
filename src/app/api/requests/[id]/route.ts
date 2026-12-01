import { z } from "zod";
import { body, DateKey, handler, HttpError, Id } from "@/lib/api";
import { getStore } from "@/lib/store";

type Ctx = { params: Promise<{ id: string }> };

const Patch = z.object({
  text: z.string().trim().min(1).max(2000).optional(),
  answeredAt: DateKey.nullable().optional(),
  answerNote: z.string().trim().max(1000).nullable().optional(),
});

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const id = Id.parse((await ctx.params).id);
  const patch = await body(req, Patch);
  const store = getStore();
  if (!(await store.getRequest(id))) throw new HttpError(404, "That request was deleted.");
  // New wording means the old scripture may no longer fit.
  await store.updateRequest(id, patch.text !== undefined ? { ...patch, scripture: null } : patch);
  return Response.json(await store.getRequest(id));
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const id = Id.parse((await ctx.params).id);
  await getStore().deleteRequest(id);
  return Response.json({ ok: true });
});
