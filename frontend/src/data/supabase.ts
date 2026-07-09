// Supabase store — activates automatically when VITE_SUPABASE_URL and
// VITE_SUPABASE_ANON_KEY are set (added in step: Supabase integration).
// Until then the app uses the local IndexedDB store.
import type { DataStore } from "./store";

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export function isSupabaseConfigured(): boolean {
  return Boolean(URL && KEY);
}

// Real implementation is wired up in the Supabase integration step. Until keys
// are provided this is never used (index.ts picks localStore instead).
const notConfigured = () => {
  throw new Error("Supabase is not configured yet.");
};

export const supabaseStore: DataStore = new Proxy({} as DataStore, {
  get() {
    return notConfigured;
  },
});
