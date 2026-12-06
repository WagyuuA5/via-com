import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/lib/i18n/routing";
import { updateSession } from "@/lib/supabase/middleware";

const handleI18nRouting = createIntlMiddleware(routing);

const NON_LOCALIZED_PREFIXES = [
  "/api",
  "/admin",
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

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Panel /admin tetap hanya Bahasa Indonesia di luar prefix; arahkan /en/admin aman ke /admin
  if (pathname === "/en/admin" || pathname.startsWith("/en/admin/")) {
    const target = pathname.slice(3) || "/admin";
    return NextResponse.redirect(new URL(target, request.url));
  }

  if (isNonLocalizedPath(pathname)) {
    return updateSession(request);
  }

  const intlResponse = handleI18nRouting(request);

  // Jika next-intl melakukan redirect (mis. /id/sewa -> /sewa), langsung kembalikan
  if (intlResponse.headers.get("location")) {
    return intlResponse;
  }

  return updateSession(request, intlResponse);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
