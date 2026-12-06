import type { MetadataRoute } from "next";
import { getAllPublishedPostSlugs } from "@/features/blog/queries";
import {
  buildLocalizedSitemapEntry,
  PUBLIC_STATIC_PATHS,
} from "@/features/seo/sitemap-builder";
import { env, hasSupabaseEnv } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = env.siteUrl;
  const entries: MetadataRoute.Sitemap = [];

  // 1. Halaman statis publik (ID & EN dengan alternates hreflang)
  for (const path of PUBLIC_STATIC_PATHS) {
    entries.push(...buildLocalizedSitemapEntry(baseUrl, path));
  }

  // 2. Produk aktif (sewa & beli)
  if (hasSupabaseEnv()) {
    const supabase = createPublicClient();
    const { data: products } = await supabase
      .from("products")
      .select("slug, is_for_rent, is_for_sale, updated_at")
      .eq("is_active", true);

    for (const p of (products ?? []) as Array<{
      slug: string;
      is_for_rent: boolean;
      is_for_sale: boolean;
      updated_at: string;
    }>) {
      if (p.is_for_rent) {
        entries.push(
          ...buildLocalizedSitemapEntry(baseUrl, `/sewa/${p.slug}`, p.updated_at)
        );
      }
      if (p.is_for_sale) {
        entries.push(
          ...buildLocalizedSitemapEntry(baseUrl, `/beli/${p.slug}`, p.updated_at)
        );
      }
    }
  }

  // 3. Artikel blog published
  const posts = await getAllPublishedPostSlugs();
  for (const post of posts) {
    const url =
      post.locale === "en"
        ? `${baseUrl}/en/blog/${post.slug}`
        : `${baseUrl}/blog/${post.slug}`;
    entries.push({
      url,
      lastModified: post.updatedAt,
    });
  }

  return entries;
}
