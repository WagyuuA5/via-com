import Image from "next/image";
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
 * Bagian Berita & Artikel Terbaru (Bagian 8.3):
 * - Kartu: cover 16:9, kategori, judul 2 baris, ringkasan 2 baris, tanggal
 * - Disembunyikan otomatis bila belum ada artikel terpublikasi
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
    <section className="vcom-section-divider bg-surface-muted/60 py-10 md:py-16">
      <div className="vcom-container space-y-10">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-3">
            <span className="inline-flex rounded-full bg-[#FFF4E5] px-3 py-1 text-xs font-semibold tracking-wider text-[#9A4D00] uppercase">
              {isEn ? "Latest News & Tips" : "Berita & Tips Terbaru"}
            </span>
            <h2 className="vcom-h2 font-extrabold">
              {isEn ? "Guides & Updates" : "Panduan & Info Perangkat"}
            </h2>
            <span className="vcom-section-bar" aria-hidden="true" />
          </div>

          <Button variant="more" size="md" asChild className="whitespace-nowrap">
            <Link href="/blog">
              <span>{isEn ? "View All News" : "Lihat Semua Berita"}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {latest.map((post, idx) => (
            <Reveal key={post.id} index={idx} className="h-full">
              <Card className="vcom-card-interactive vcom-elev-1 flex h-full flex-col overflow-hidden border-[#E2E8F0] bg-white">
                {/* Cover 16:9 */}
                <Link
                  href={`/blog/${post.slug}`}
                  aria-label={post.title}
                  className="relative block aspect-video w-full overflow-hidden bg-[#F5F8FD]"
                >
                  {post.coverImagePath ? (
                    <Image
                      src={post.coverImagePath}
                      alt={post.title}
                      fill
                      sizes="(min-width: 768px) 33vw, 100vw"
                      className="object-cover transition-transform duration-300 hover:scale-105"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="flex h-full w-full items-center justify-center"
                      style={{
                        backgroundImage:
                          "linear-gradient(135deg, #061B45 0%, #0A3D91 100%)",
                      }}
                    >
                      <span className="text-xs font-bold tracking-wider text-white/80 uppercase">
                        Via Computama
                      </span>
                    </div>
                  )}
                </Link>

                <CardHeader className="space-y-2 pb-2">
                  <div className="flex flex-wrap gap-1.5">
                    {post.tags.slice(0, 2).map((tag) => (
                      <Badge
                        key={tag}
                        variant="secondary"
                        className="bg-[#FFF4E5] text-[11px] font-semibold text-[#9A4D00]"
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                  <CardTitle className="line-clamp-2 text-base font-bold leading-snug text-[#0B1220] sm:text-lg">
                    <Link
                      href={`/blog/${post.slug}`}
                      className="transition-colors hover:text-[#0A3D91]"
                    >
                      {post.title}
                    </Link>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col justify-between space-y-4">
                  <p className="line-clamp-2 text-sm leading-relaxed text-[#64748B]">
                    {post.excerpt}
                  </p>
                  <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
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
