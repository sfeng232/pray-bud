import { handler, HttpError, Id } from "@/lib/api";
import { findScripture } from "@/lib/scripture";
import { getStore } from "@/lib/store";

type Ctx = { params: Promise<{ id: string }> };

export const maxDuration = 60;

export const POST = handler(async (_req: Request, ctx: Ctx) => {
  const id = Id.parse((await ctx.params).id);
  const store = getStore();
  const request = await store.getRequest(id);
  if (!request) throw new HttpError(404, "That request was deleted.");
  const person = await store.getPerson(request.personId);
  if (!person) throw new HttpError(404, "That person was removed.");
  const scripture = await findScripture(person, request);
  await store.updateRequest(id, { scripture });
  return Response.json(scripture);
});
