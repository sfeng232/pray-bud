import { handler, HttpError } from "@/lib/api";
import { pushAvailable, pushToAll } from "@/lib/push";
import { getStore } from "@/lib/store";

export const POST = handler(async () => {
  if (!pushAvailable()) throw new HttpError(503, "Notifications aren't set up on the server yet (no VAPID keys).");
  const r = await pushToAll(getStore(), {
    title: "PrayBud",
    body: "Notifications are working. You'll get one at your prayer time.",
    url: "/",
    tag: "test",
  });
  if (!r.devices) throw new HttpError(400, "No devices are signed up. Turn on notifications on this device first.");
  return Response.json(r);
});
