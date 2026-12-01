import { z } from "zod";
import { body, handler } from "@/lib/api";
import { getStore } from "@/lib/store";

const Sub = z.object({
  endpoint: z.url().max(2000).refine((u) => u.startsWith("https://"), "Push endpoints must be https."),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

export const POST = handler(async (req: Request) => {
  const sub = await body(req, Sub);
  await getStore().addPushSub({ endpoint: sub.endpoint, keys: sub.keys });
  return Response.json({ ok: true });
});

export const DELETE = handler(async (req: Request) => {
  const { endpoint } = await body(req, z.object({ endpoint: z.string().max(2000) }));
  await getStore().removePushSub(endpoint);
  return Response.json({ ok: true });
});
