import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getRequiredSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database.types";

/**
 * Client publik stateless (tanpa cookies) untuk kueri katalog publik
 * dan halaman detail ISR / generateStaticParams.
 */
export function createPublicClient() {
  const { url, anonKey } = getRequiredSupabaseEnv();
  return createSupabaseClient<Database>(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
