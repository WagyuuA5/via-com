import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { env, hasSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database.types";

type CookieToSet = {
  name: string;
  value: string;
  options: CookieOptions;
};

const PROTECTED_USER_PATHS = ["/akun", "/checkout", "/servis/baru"];

export function stripLocalePrefix(pathname: string): {
  locale: "id" | "en";
  normalizedPath: string;
} {
  if (pathname === "/en") {
    return { locale: "en", normalizedPath: "/" };
  }
  if (pathname.startsWith("/en/")) {
    return { locale: "en", normalizedPath: pathname.slice(3) || "/" };
  }
  return { locale: "id", normalizedPath: pathname };
}

function isProtectedUserPath(normalizedPath: string): boolean {
  return PROTECTED_USER_PATHS.some(
    (prefix) =>
      normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)
  );
}

export async function updateSession(
  request: NextRequest,
  baseResponse?: NextResponse
) {
  const { pathname } = request.nextUrl;
  const { locale, normalizedPath } = stripLocalePrefix(pathname);
  const isAdminPath =
    normalizedPath === "/admin" || normalizedPath.startsWith("/admin/");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-vcom-area", isAdminPath ? "admin" : "user");

  let response =
    baseResponse ??
    NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });

  if (!hasSupabaseEnv()) {
    return response;
  }

  const supabase = createServerClient<Database>(
    env.supabaseUrl,
    env.supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          if (!baseResponse) {
            response = NextResponse.next({
              request: {
                headers: requestHeaders,
              },
            });
          }
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  // Selalu gunakan getUser() (bukan getSession()) untuk verifikasi sesi di server.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isAdminPath) {
    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", "/admin");
      return NextResponse.redirect(loginUrl);
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle<{ role: "user" | "admin" }>();

    if (profile?.role !== "admin") {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  if (isProtectedUserPath(normalizedPath) && !user) {
    const loginPath = locale === "en" ? "/en/login" : "/login";
    const loginUrl = new URL(loginPath, request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}
