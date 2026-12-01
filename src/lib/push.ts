import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import type { Store } from "./store";

let configured = false;

export function pushAvailable() {
  return !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

function configure() {
  if (configured) return;
  setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:praybud@example.com",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  configured = true;
}

export type PushPayload = { title: string; body: string; url?: string; tag?: string };

/** Sends to every registered device; forgets devices whose subscription has expired. */
export async function pushToAll(store: Store, payload: PushPayload) {
  if (!pushAvailable()) return { sent: 0, failed: 0, devices: 0 };
  configure();
  const subs = await store.listPushSubs();
  let sent = 0;
  let failed = 0;
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await sendNotification(sub, JSON.stringify(payload), { TTL: 60 * 60 * 6 });
        sent++;
      } catch (e) {
        failed++;
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await store.removePushSub(sub.endpoint);
        else console.error("push failed", status, (e as Error).message);
      }
    }),
  );
  return { sent, failed, devices: subs.length };
}
