import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseSettings } from "./settings";

let client: SupabaseClient | null = null;

/** Supabase in the browser. Null until its settings are filled in. */
export function getSupabase(): SupabaseClient | null {
  if (!supabaseSettings || typeof window === "undefined") return null;
  client ??= createBrowserClient(supabaseSettings.url, supabaseSettings.key);
  return client;
}
