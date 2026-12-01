import "server-only";
import type { Store } from "./shared";
import { FileStore } from "./file";
import { SupabaseStore } from "./supabase";

export * from "./shared";

let store: Store | null = null;

export function getStore(): Store {
  if (store) return store;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    store = new SupabaseStore(url, key);
  } else {
    if (process.env.VERCEL) {
      throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set on Vercel.");
    }
    store = new FileStore();
  }
  return store;
}
