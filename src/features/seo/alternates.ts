import type { Metadata } from "next";
import { env } from "@/lib/env";

/**
 * Membangun alternates (canonical + hreflang id, en, x-default) untuk halaman publik.
 * @param pathname path tanpa prefix locale, misal "/", "/sewa", "/blog/slug"
 * @param locale locale aktif saat ini ("id" | "en")
 */
export function buildPageAlternates(
  pathname: string,
  locale: string = "id"
): NonNullable<Metadata["alternates"]> {
  const base = env.siteUrl.replace(/\/+$/, "");
  const cleanPath = pathname === "/" ? "" : pathname.startsWith("/") ? pathname : `/${pathname}`;
  const idUrl = `${base}${cleanPath || "/"}`;
  const enUrl = `${base}/en${cleanPath}`;

  return {
    canonical: locale === "en" ? enUrl : idUrl,
    languages: {
      id: idUrl,
      en: enUrl,
      "x-default": idUrl,
    },
  };
}
