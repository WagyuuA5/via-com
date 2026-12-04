import { createBrowserClient } from "@supabase/ssr";
import { getRequiredSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database.types";

export function createClient() {
  const { url, anonKey } = getRequiredSupabaseEnv();
  return createBrowserClient<Database>(url, anonKey);
}
