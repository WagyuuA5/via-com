import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { env, hasSupabaseEnv } from "@/lib/env";
import { adminPath, isAdminAuthPath, type AdminMode, type Surface } from "@/lib/surface";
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

/**
 * Menghapus atribut `domain` dari opsi cookie agar sesi Supabase selalu host-only.
 */
export function toHostOnlyCookieOptions(
  options?: CookieOptions
): CookieOptions {
  if (!options) return {};
  const copy = { ...options };
  delete copy.domain;
  return copy;
}

export async function updateSession(
  request: NextRequest,
  baseResponse?: NextResponse,
  options?: {
    surface?: Surface;
    mode?: AdminMode;
    skipAuthGate?: boolean;
  }
) {
  const surface = options?.surface ?? "public";
  const mode = options?.mode ?? "path";
  const { pathname } = request.nextUrl;
  const { locale, normalizedPath } = stripLocalePrefix(pathname);
  const isAdminArea =
    surface === "admin" ||
    normalizedPath === "/admin" ||
    normalizedPath.startsWith("/admin/");
  const isAuthPage = isAdminArea && isAdminAuthPath(pathname);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-vcom-area", isAdminArea ? "admin" : "user");
  requestHeaders.set("x-vcom-surface", surface);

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
          cookiesToSet.forEach(({ name, value, options: cookieOpts }) => {
            response.cookies.set(name, value, toHostOnlyCookieOptions(cookieOpts));
          });
        },
      },
    }
  );

  // Selalu gunakan getUser() (bukan getSession()) untuk verifikasi sesi di server.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (options?.skipAuthGate) {
    return response;
  }

  if (isAdminArea && !isAuthPage) {
    if (!user) {
      const loginTarget =
        mode === "host"
          ? adminPath("/login", "host")
          : "/login";
      const nextTarget =
        mode === "host"
          ? pathname === "/" ? "/" : pathname
          : pathname;
      const loginUrl = new URL(loginTarget, request.url);
      loginUrl.searchParams.set("next", nextTarget);
      return NextResponse.redirect(loginUrl);
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle<{ role: "user" | "admin" }>();

    if (profile?.role !== "admin") {
      if (mode === "host") {
        return NextResponse.redirect(new URL(adminPath("/login", "host"), request.url));
      }
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  if (!isAdminArea && isProtectedUserPath(normalizedPath) && !user) {
    const loginPath = locale === "en" ? "/en/login" : "/login";
    const loginUrl = new URL(loginPath, request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}
