import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Single-user login: one password (APP_PASSWORD), remembered with a signed cookie.

export const SESSION_COOKIE = "praybud_session";
const MAX_AGE = 60 * 60 * 24 * 365; // a year

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET must be set (at least 16 characters).");
  return s;
}

/** The cookie value is a MAC over the password, so changing APP_PASSWORD signs everyone out. */
function sessionToken() {
  return createHmac("sha256", secret())
    .update("praybud-session-v1:" + (process.env.APP_PASSWORD ?? ""))
    .digest("base64url");
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function passwordMatches(input: string) {
  const pw = process.env.APP_PASSWORD;
  if (!pw) throw new Error("APP_PASSWORD must be set.");
  // Compare MACs so the comparison is constant-time whatever the lengths.
  const mac = (s: string) => createHmac("sha256", secret()).update(s).digest("base64url");
  return safeEqual(mac(input), mac(pw));
}

export async function isSignedIn() {
  const c = (await cookies()).get(SESSION_COOKIE)?.value;
  return !!c && safeEqual(c, sessionToken());
}

export async function signIn() {
  (await cookies()).set(SESSION_COOKIE, sessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function signOut() {
  (await cookies()).delete(SESSION_COOKIE);
}
