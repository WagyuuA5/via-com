import type { MetadataRoute } from "next";

export const PUBLIC_STATIC_PATHS = [
  "/",
  "/sewa",
  "/beli",
  "/penawaran",
  "/pengantaran",
  "/servis",
  "/garansi",
  "/blog",
  "/tentang",
  "/kontak",
  "/syarat-ketentuan",
  "/syarat-sewa",
  "/kebijakan-privasi",
  "/kebijakan-retur-garansi",
] as const;

export function buildLocalizedSitemapEntry(
  baseUrl: string,
  path: string,
  lastModified?: string | Date
): MetadataRoute.Sitemap[number][] {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const cleanPath = path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  const idUrl = `${cleanBase}${cleanPath || "/"}`;
  const enUrl = `${cleanBase}/en${cleanPath}`;
  const alternates = {
    languages: {
      id: idUrl,
      en: enUrl,
      "x-default": idUrl,
    },
  };

  return [
    {
      url: idUrl,
      lastModified: lastModified ?? new Date(),
      alternates,
    },
    {
      url: enUrl,
      lastModified: lastModified ?? new Date(),
      alternates,
    },
  ];
}
