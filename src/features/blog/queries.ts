import { hasSupabaseEnv } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";

export type BlogPostRow = {
  id: string;
  locale: "id" | "en";
  slug: string;
  title: string;
  excerpt: string;
  contentMd: string;
  coverImagePath: string | null;
  tags: string[];
  publishedAt: string;
  updatedAt: string;
  seoTitle: string | null;
  seoDescription: string | null;
};

export const BLOG_PAGE_SIZE = 9;

type RawPost = {
  id: string;
  locale: "id" | "en";
  slug: string;
  title: string;
  excerpt: string;
  content_md: string;
  cover_image_path: string | null;
  tags: string[] | null;
  published_at: string;
  updated_at: string;
  seo_title: string | null;
  seo_description: string | null;
};

function mapPost(row: RawPost): BlogPostRow {
  return {
    id: row.id,
    locale: row.locale,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    contentMd: row.content_md,
    coverImagePath: row.cover_image_path,
    tags: row.tags ?? [],
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
  };
}

export async function getPublishedPosts(
  locale: "id" | "en",
  page: number = 1,
  tag?: string
): Promise<{ posts: BlogPostRow[]; total: number; allTags: string[] }> {
  if (!hasSupabaseEnv()) return { posts: [], total: 0, allTags: [] };

  const supabase = createPublicClient();
  const safePage = Math.max(1, page);
  const from = (safePage - 1) * BLOG_PAGE_SIZE;
  const to = from + BLOG_PAGE_SIZE - 1;

  let query = supabase
    .from("posts" as never)
    .select(
      "id, locale, slug, title, excerpt, content_md, cover_image_path, tags, published_at, updated_at, seo_title, seo_description",
      { count: "exact" }
    )
    .eq("locale", locale)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .range(from, to);

  if (tag && tag.trim()) {
    query = query.contains("tags", [tag.trim()]);
  }

  const [{ data, count }, { data: tagRows }] = await Promise.all([
    query,
    supabase
      .from("posts" as never)
      .select("tags")
      .eq("locale", locale)
      .eq("status", "published")
      .lte("published_at", new Date().toISOString()),
  ]);

  const tagSet = new Set<string>();
  for (const r of (tagRows ?? []) as Array<{ tags: string[] | null }>) {
    for (const tg of r.tags ?? []) tagSet.add(tg);
  }

  return {
    posts: ((data ?? []) as unknown as RawPost[]).map(mapPost),
    total: count ?? 0,
    allTags: Array.from(tagSet).sort(),
  };
}

export async function getPublishedPostBySlug(
  locale: "id" | "en",
  slug: string
): Promise<BlogPostRow | null> {
  if (!hasSupabaseEnv()) return null;

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("posts" as never)
    .select(
      "id, locale, slug, title, excerpt, content_md, cover_image_path, tags, published_at, updated_at, seo_title, seo_description"
    )
    .eq("locale", locale)
    .eq("slug", slug)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .maybeSingle();

  if (error || !data) return null;
  return mapPost(data as unknown as RawPost);
}

export async function getRelatedPosts(
  locale: "id" | "en",
  excludeId: string
): Promise<BlogPostRow[]> {
  if (!hasSupabaseEnv()) return [];

  const supabase = createPublicClient();
  const { data } = await supabase
    .from("posts" as never)
    .select(
      "id, locale, slug, title, excerpt, content_md, cover_image_path, tags, published_at, updated_at, seo_title, seo_description"
    )
    .eq("locale", locale)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .neq("id", excludeId)
    .order("published_at", { ascending: false })
    .limit(3);

  return ((data ?? []) as unknown as RawPost[]).map(mapPost);
}

export async function getAllPublishedPostSlugs(): Promise<
  Array<{ locale: "id" | "en"; slug: string; updatedAt: string }>
> {
  if (!hasSupabaseEnv()) return [];

  const supabase = createPublicClient();
  const { data } = await supabase
    .from("posts" as never)
    .select("locale, slug, updated_at")
    .eq("status", "published")
    .lte("published_at", new Date().toISOString());

  return ((data ?? []) as Array<{
    locale: "id" | "en";
    slug: string;
    updated_at: string;
  }>).map((r) => ({
    locale: r.locale,
    slug: r.slug,
    updatedAt: r.updated_at,
  }));
}
