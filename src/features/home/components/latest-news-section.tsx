import { getLocale } from "next-intl/server";
import { ArrowRight, Calendar, Clock } from "lucide-react";
import { Reveal } from "@/components/motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublishedPosts } from "@/features/blog/queries";
import { estimateReadingMinutes } from "@/features/blog/utils";
import { formatOrderDate } from "@/features/orders/utils";
import { Link } from "@/lib/i18n/navigation";

/**
 * Bagian Berita & Artikel Terbaru (Fase 15 D.4):
 * - Aksen oranye ke merah (.vcom-news-gradient)
 * - Disembunyikan otomatis bila belum ada artikel terpublikasi (Aturan G)
 */
export async function LatestNewsSection() {
  const rawLocale = await getLocale();
  const locale = rawLocale === "en" ? "en" : "id";
  const isEn = locale === "en";

  const { posts } = await getPublishedPosts(locale, 1);
  const latest = posts.slice(0, 3);
  if (latest.length === 0) {
    return null;
  }

  return (
    <section className="vcom-section-divider bg-surface-muted/60 py-16 md:py-20">
      <div className="vcom-container space-y-10">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-3">
            <span className="vcom-news-gradient inline-flex rounded-full px-3 py-1 text-xs font-semibold tracking-wider text-white uppercase">
              {isEn ? "Latest News & Guides" : "Berita & Panduan Terbaru"}
            </span>
            <h2 className="vcom-h2 font-extrabold">
              {isEn ? "Insights for Your IT Team" : "Wawasan untuk Tim IT Anda"}
            </h2>
            <span className="vcom-section-bar" aria-hidden="true" />
          </div>

          <Button
            variant="outline"
            size="md"
            asChild
            className="border-orange-600/40 text-orange-700 hover:bg-orange-600 hover:text-white"
          >
            <Link href="/blog">
              <span>{isEn ? "View All News" : "Lihat Semua Berita"}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {latest.map((post, idx) => (
            <Reveal key={post.id} index={idx} className="h-full">
              <Card className="vcom-card-interactive vcom-elev-1 flex h-full flex-col border-border/80 bg-white">
                <div className="vcom-news-gradient h-1.5 w-full" aria-hidden="true" />
                <CardHeader className="space-y-2 pb-3">
                  <div className="flex flex-wrap gap-1.5">
                    {post.tags.slice(0, 2).map((tag) => (
                      <Badge
                        key={tag}
                        variant="secondary"
                        className="bg-orange-50 text-[11px] font-semibold text-orange-700"
                      >
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                  <CardTitle className="line-clamp-2 text-base font-bold leading-snug sm:text-lg">
                    <Link
                      href={`/blog/${post.slug}`}
                      className="transition-colors hover:text-[#0d6efd]"
                    >
                      {post.title}
                    </Link>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col justify-between space-y-4">
                  <p className="line-clamp-3 text-sm leading-relaxed text-[#6b7280]">
                    {post.excerpt}
                  </p>
                  <div className="flex items-center justify-between border-t border-border/70 pt-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatOrderDate(post.publishedAt)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {estimateReadingMinutes(post.contentMd)}{" "}
                      {isEn ? "min" : "mnt"}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
