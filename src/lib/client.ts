import type { AppState } from "./types";

export type Features = { claude: boolean; push: boolean };
export type ClientState = AppState & { features: Features };

/** JSON fetch against our own API. Throws an Error with a readable message; sends you to login on 401. */
export async function api<T = unknown>(path: string, method = "GET", data?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: data !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: data !== undefined ? JSON.stringify(data) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new Error("Couldn't reach PrayBud. Check your connection and try again.");
  }
  if (res.status === 401) {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- session expired: hard reload to the login page
    window.location.href = "/login";
    throw new Error("Please sign in again.");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status}).`);
  return json as T;
}
