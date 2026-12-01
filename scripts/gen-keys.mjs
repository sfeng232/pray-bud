// Prints fresh secrets for .env.local / Vercel environment variables.
import { generateVAPIDKeys } from "web-push";
import { randomBytes } from "node:crypto";

const { publicKey, privateKey } = generateVAPIDKeys();
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${privateKey}`);
console.log(`SESSION_SECRET=${randomBytes(32).toString("hex")}`);
console.log(`CRON_SECRET=${randomBytes(24).toString("hex")}`);
