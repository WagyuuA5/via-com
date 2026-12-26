import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getRequiredSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database.types";

type CookieToSet = {
  name: string;
  value: string;
  options: CookieOptions;
};

export async function createClient() {
  const { url, anonKey } = getRequiredSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            // Pastikan cookie sesi selalu host-only (tanpa atribut Domain) agar host publik & admin tidak berbagi sesi
            const hostOnlyOptions = options ? { ...options } : {};
            delete hostOnlyOptions.domain;
            cookieStore.set(name, value, hostOnlyOptions);
          });
        } catch {
          // Dipanggil dari Server Component (read-only cookie);
          // refresh session ditangani di src/middleware.ts.
        }
      },
    },
  });
}
