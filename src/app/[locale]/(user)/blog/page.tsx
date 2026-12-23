import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { BookOpen, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BLOG_PAGE_SIZE,
  getPublishedPosts,
} from "@/features/blog/queries";
import { estimateReadingMinutes } from "@/features/blog/utils";
import { formatOrderDate } from "@/features/orders/utils";
import { buildPageAlternates } from "@/features/seo/alternates";
import { Link } from "@/lib/i18n/navigation";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const isEn = locale === "en";
  return {
    title: isEn ? "Blog & Procurement Guides" : "Blog & Panduan IT Korporat",
    description: isEn
      ? "Practical guides on corporate laptop rental, hardware specifications, and IT procurement."
      : "Artikel dan panduan praktis seputar sewa laptop korporat, pemilihan spesifikasi perangkat kerja, dan pengadaan IT.",
    alternates: buildPageAlternates("/blog", locale),
  };
}

export default async function BlogListPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; tag?: string }>;
}) {
  const [rawLocale, params] = await Promise.all([getLocale(), searchParams]);
  const locale = rawLocale === "en" ? "en" : "id";
  const isEn = locale === "en";
  const page = Math.max(1, Number(params.page) || 1);
  const activeTag = params.tag?.trim() || undefined;

  const { posts, total, allTags } = await getPublishedPosts(
    locale,
    page,
    activeTag
  );
  const totalPages = Math.max(1, Math.ceil(total / BLOG_PAGE_SIZE));

  return (
    <div className="vcom-container py-8 sm:py-12 space-y-8">
      <section className="max-w-3xl space-y-2">
        <Badge variant="secondary" className="gap-1.5">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Via Computer Journal</span>
        </Badge>
        <h1 className="vcom-h1 font-bold tracking-tight text-foreground">
          {isEn ? "Blog & IT Guides" : "Blog & Panduan Perangkat IT"}
        </h1>
        <p className="text-base text-muted-foreground">
          {isEn
            ? "Practical insights for procurement teams, IT managers, and business laptop buyers."
            : "Panduan praktis untuk tim procurement, IT manager, dan pembeli laptop bisnis."}
        </p>
      </section>

      {allTags.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant={!activeTag ? "primary" : "outline"}
            size="sm"
            asChild
          >
            <Link href="/blog">{isEn ? "All Topics" : "Semua Topik"}</Link>
          </Button>
          {allTags.map((tg) => (
            <Button
              key={tg}
              variant={activeTag === tg ? "primary" : "outline"}
              size="sm"
              asChild
            >
              <Link href={`/blog?tag=${encodeURIComponent(tg)}`}>#{tg}</Link>
            </Button>
          ))}
        </div>
      ) : null}

      {posts.length === 0 ? (
        <Card>
          <CardContent className="space-y-3 py-12 text-center">
            <BookOpen
              className="mx-auto h-10 w-10 text-muted-foreground/60"
              aria-hidden="true"
            />
            <p className="text-base font-semibold text-foreground">
              {isEn
                ? "No English articles published yet"
                : "Belum ada artikel yang dipublikasikan"}
            </p>
            <p className="mx-auto max-w-md text-sm text-muted-foreground">
              {isEn
                ? "Articles in English are coming soon. You can also explore our Indonesian guides or browse our corporate rental catalog."
                : "Artikel panduan akan segera hadir. Sementara itu, Anda dapat melihat katalog sewa atau mengajukan penawaran."}
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-2">
              <Button variant="primary" size="md" asChild>
                <Link href="/sewa">
                  {isEn ? "Browse Rental Catalog" : "Lihat Katalog Sewa"}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <Card
              key={post.id}
              className="flex flex-col justify-between border-border/80 transition hover:border-primary/40 hover:shadow-xs"
            >
              <CardHeader className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {post.tags.slice(0, 3).map((tg) => (
                    <Badge key={tg} variant="secondary" className="text-[11px]">
                      #{tg}
                    </Badge>
                  ))}
                </div>
                <CardTitle className="text-lg leading-snug">
                  <Link
                    href={`/blog/${post.slug}`}
                    className="hover:text-primary"
                  >
                    {post.title}
                  </Link>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground line-clamp-3">
                  {post.excerpt}
                </p>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{formatOrderDate(post.publishedAt)}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {estimateReadingMinutes(post.contentMd)}{" "}
                    {isEn ? "min read" : "menit baca"}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {totalPages > 1 ? (
        <nav
          aria-label="Pagination"
          className="flex items-center justify-center gap-2 pt-4"
        >
          {page > 1 ? (
            <Button variant="outline" size="sm" asChild>
              <Link
                href={`/blog?page=${page - 1}${activeTag ? `&tag=${encodeURIComponent(activeTag)}` : ""}`}
              >
                {isEn ? "Previous" : "Sebelumnya"}
              </Link>
            </Button>
          ) : null}
          <span className="text-xs text-muted-foreground">
            {page} / {totalPages}
          </span>
          {page < totalPages ? (
            <Button variant="outline" size="sm" asChild>
              <Link
                href={`/blog?page=${page + 1}${activeTag ? `&tag=${encodeURIComponent(activeTag)}` : ""}`}
              >
                {isEn ? "Next" : "Berikutnya"}
              </Link>
            </Button>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
