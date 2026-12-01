import { z } from "zod";
import { body, handler, HttpError, Id } from "@/lib/api";
import { getStore } from "@/lib/store";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handler(async (req: Request, ctx: Ctx) => {
  const personId = Id.parse((await ctx.params).id);
  const { text } = await body(req, z.object({ text: z.string().trim().min(1, "Write the request first.").max(2000) }));
  const store = getStore();
  if (!(await store.getPerson(personId))) throw new HttpError(404, "That person was removed.");
  return Response.json(await store.createRequest(personId, text), { status: 201 });
});
