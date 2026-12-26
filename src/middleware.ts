import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { routing } from "@/lib/i18n/routing";
import {
  buildRobotsTxt,
  buildSecurityHeaders,
} from "@/lib/security-headers";
import {
  adminPath,
  getAdminMode,
  isAdminHostPassthroughPath,
  isAllowedAdminHostAppPath,
  isPublicAdminPathAttempt,
  resolveSurface,
  type SurfaceEnv,
} from "@/lib/surface";
import { updateSession } from "@/lib/supabase/middleware";

const handleI18nRouting = createIntlMiddleware(routing);

const NON_LOCALIZED_PREFIXES = [
  "/api",
  "/admin",
  "/data",
  "/sitemap.xml",
  "/robots.txt",
  "/manifest.webmanifest",
  "/opengraph-image",
  "/twitter-image",
  "/icon",
];

function isNonLocalizedPath(pathname: string): boolean {
  return NON_LOCALIZED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function applyHeaders(
  response: NextResponse,
  headers: Record<string, string>
): NextResponse {
  for (const [key, value] of Object.entries(headers)) {
    response.headers.set(key, value);
  }
  return response;
}

export async function handleMiddleware(
  request: NextRequest,
  envInput: SurfaceEnv = process.env,
  deps?: {
    runUpdateSession?: typeof updateSession;
  }
): Promise<NextResponse> {
  const runSession = deps?.runUpdateSession ?? updateSession;
  const isProd = envInput.NODE_ENV === "production";
  const mode = getAdminMode(envInput);
  // BACA HANYA header Host (JANGAN x-forwarded-host)
  const hostHeader = request.headers.get("host");
  const surface = resolveSurface(hostHeader, envInput);
  const { pathname, search } = request.nextUrl;

  // =========================================================================
  // 1. HOST ADMIN (hanya aktif bila mode === "host" dan Host === ADMIN_HOST)
  // =========================================================================
  if (surface === "admin") {
    const adminHeaders = buildSecurityHeaders("admin", pathname, isProd);

    // robots.txt khusus host admin: Disallow: /
    if (pathname === "/robots.txt") {
      return applyHeaders(
        new NextResponse(buildRobotsTxt("admin", env.siteUrl), {
          status: 200,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        }),
        adminHeaders
      );
    }

    // Rute pass-through tanpa rewrite /admin (/api/health, /api/auth/admin-callback, icon)
    if (isAdminHostPassthroughPath(pathname)) {
      const res =
        pathname === "/api/health"
          ? NextResponse.next()
          : await runSession(request, undefined, {
              surface: "admin",
              mode: "host",
              skipAuthGate: true,
            });
      return applyHeaders(res, adminHeaders);
    }

    // Hindari dua alamat: /admin atau /admin/x -> 308 permanen ke / atau /x
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      const cleanTarget = `${adminPath(pathname, "host")}${search}`;
      return applyHeaders(
        NextResponse.redirect(new URL(cleanTarget, request.url), 308),
        adminHeaders
      );
    }

    // Tolak seluruh rute publik (/sewa, /beli, /en/..., /blog/x, dsb.) dengan 404 generik
    if (!isAllowedAdminHostAppPath(pathname)) {
      return applyHeaders(
        new NextResponse("Not Found", {
          status: 404,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        }),
        adminHeaders
      );
    }

    // Halaman daftar admin (/daftar) WAJIB membawa parameter token 64-hex; tanpa format token valid -> 404
    if (pathname === "/daftar") {
      const rawToken = request.nextUrl.searchParams.get("token")?.trim() ?? "";
      if (!/^[0-9a-f]{64}$/i.test(rawToken)) {
        return applyHeaders(
          new NextResponse("Not Found", {
            status: 404,
            headers: {
              "Content-Type": "text/plain; charset=utf-8",
              "Cache-Control": "no-store",
            },
          }),
          adminHeaders
        );
      }
    }

    // Rewrite internal:
    // - /daftar, /login, /lupa-password, /reset-password -> /admin-auth/* (tanpa AdminLayout requireAdmin)
    // - "/" -> "/admin", "/x" -> "/admin/x" (URL browser tetap bersih)
    const isAuthRoute =
      pathname === "/daftar" ||
      pathname === "/login" ||
      pathname === "/lupa-password" ||
      pathname === "/reset-password";
    const internalPath = isAuthRoute
      ? `/admin-auth${pathname}`
      : pathname === "/"
        ? "/admin"
        : `/admin${pathname}`;
    const internalTarget = new URL(`${internalPath}${search}`, request.url);
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-vcom-area", "admin");
    requestHeaders.set("x-vcom-surface", "admin");

    const rewriteRes = NextResponse.rewrite(internalTarget, {
      request: { headers: requestHeaders },
    });

    const sessionRes = await runSession(request, rewriteRes, {
      surface: "admin",
      mode: "host",
    });
    return applyHeaders(sessionRes, adminHeaders);
  }

  // =========================================================================
  // 2. HOST PUBLIK & HOST TAK DIKENAL (unknown-public)
  // =========================================================================
  const publicHeaders = buildSecurityHeaders("public", pathname, isProd);

  // Blokir akses langsung /admin-auth/* dan /daftar di host publik pada SEMUA mode
  if (
    pathname === "/admin-auth" ||
    pathname.startsWith("/admin-auth/") ||
    pathname === "/daftar" ||
    pathname.startsWith("/daftar/") ||
    pathname === "/id/daftar" ||
    pathname === "/en/daftar"
  ) {
    return applyHeaders(
      new NextResponse("Not Found", {
        status: 404,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }),
      publicHeaders
    );
  }

  // Mode host: blokir SEMUA percobaan jalur admin di host publik & host asing dengan 404
  if (mode === "host" && isPublicAdminPathAttempt(pathname)) {
    return applyHeaders(
      new NextResponse("Not Found", {
        status: 404,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }),
      publicHeaders
    );
  }

  // robots.txt publik (tanpa penyebutan /admin)
  if (pathname === "/robots.txt") {
    return applyHeaders(
      new NextResponse(buildRobotsTxt("public", env.siteUrl), {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      }),
      publicHeaders
    );
  }

  // Mode path (pengembangan / preview / CI): pertahankan perilaku /admin & /en/admin
  if (pathname === "/en/admin" || pathname.startsWith("/en/admin/")) {
    const target = pathname.slice(3) || "/admin";
    return NextResponse.redirect(new URL(target, request.url));
  }

  // Halaman /klien dihapus (Fase 20) — alihkan permanen ke beranda sesuai locale
  if (pathname === "/klien" || pathname === "/id/klien") {
    return applyHeaders(
      NextResponse.redirect(new URL("/", request.url), 308),
      publicHeaders
    );
  }
  if (pathname === "/en/klien") {
    return applyHeaders(
      NextResponse.redirect(new URL("/en", request.url), 308),
      publicHeaders
    );
  }

  if (isNonLocalizedPath(pathname)) {
    const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");
    const res = await runSession(request, undefined, {
      surface: isAdminPath ? "admin" : "public",
      mode,
    });
    return applyHeaders(
      res,
      isAdminPath ? buildSecurityHeaders("admin", pathname, isProd) : publicHeaders
    );
  }

  const intlResponse = handleI18nRouting(request);

  // Jika next-intl melakukan redirect (mis. /id/sewa -> /sewa), langsung kembalikan
  if (intlResponse.headers.get("location")) {
    return applyHeaders(intlResponse, publicHeaders);
  }

  const res = await runSession(request, intlResponse, {
    surface: "public",
    mode,
  });
  return applyHeaders(res, publicHeaders);
}

export async function middleware(request: NextRequest) {
  return handleMiddleware(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|data/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|json)$).*)",
  ],
};
