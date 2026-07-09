// Active data store. Swaps to the Supabase store once configured (see supabase.ts).
import { localStore } from "./local";
import { supabaseStore, isSupabaseConfigured } from "./supabase";
import type { DataStore } from "./store";

export const store: DataStore = isSupabaseConfigured() ? supabaseStore : localStore;
export const usingCloud = isSupabaseConfigured();

export * from "./types";
export { uid } from "./store";
