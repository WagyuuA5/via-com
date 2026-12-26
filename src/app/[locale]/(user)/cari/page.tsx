import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { ArrowRight, BookOpen, Laptop, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCatalogProducts } from "@/features/catalog/queries";
import { getPublishedPosts } from "@/features/blog/queries";
import { Link } from "@/lib/i18n/navigation";

export const metadata: Metadata = {
  title: "Pencarian",
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [rawLocale, params] = await Promise.all([getLocale(), searchParams]);
  const locale = rawLocale === "en" ? "en" : "id";
  const isEn = locale === "en";
  const q = (params.q ?? "").trim();

  const filterParams = {
    q,
    kategori: "",
    brand: "",
    stok: "semua" as const,
    urut: "terbaru" as const,
    halaman: 1,
  };

  const [rentResult, buyResult, blogResult] = q
    ? await Promise.all([
        getCatalogProducts("rent", filterParams, locale),
        getCatalogProducts("buy", filterParams, locale),
        getPublishedPosts(locale, 1),
      ])
    : [
        { items: [], total: 0 },
        { items: [], total: 0 },
        { posts: [], total: 0 },
      ];

  // Gabungkan produk unik dari sewa & beli
  const seen = new Set<string>();
  const matchedProducts: Array<{
    id: string;
    name: string;
    slug: string;
    brand: string;
    href: string;
    badge: string;
  }> = [];

  for (const p of rentResult.items) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      matchedProducts.push({
        id: p.id,
        name: p.name,
        slug: p.slug,
        brand: p.brand,
        href: `/sewa/${p.slug}`,
        badge: isEn ? "Rental" : "Sewa",
      });
    }
  }
  for (const p of buyResult.items) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      matchedProducts.push({
        id: p.id,
        name: p.name,
        slug: p.slug,
        brand: p.brand,
        href: `/beli/${p.slug}`,
        badge: isEn ? "Buy" : "Beli",
      });
    }
  }

  const lowerQ = q.toLowerCase();
  const matchedPosts = q
    ? blogResult.posts.filter(
        (post) =>
          post.title.toLowerCase().includes(lowerQ) ||
          post.excerpt.toLowerCase().includes(lowerQ) ||
          post.tags.some((tg) => tg.toLowerCase().includes(lowerQ))
      )
    : [];

  return (
    <div className="vcom-container space-y-8 py-10 sm:py-14">
      <div className="max-w-2xl space-y-3">
        <p className="vcom-eyebrow">{isEn ? "Site Search" : "Pencarian Situs"}</p>
        <h1 className="vcom-h1 font-extrabold">
          {q
            ? isEn
              ? `Search results for "${q}"`
              : `Hasil pencarian "${q}"`
            : isEn
              ? "Search Products & Articles"
              : "Cari Produk & Artikel"}
        </h1>
        <span className="vcom-section-bar" aria-hidden="true" />
      </div>

      <form action="" method="get" className="flex max-w-xl gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder={
              isEn
                ? "Type laptop model, brand, or topic..."
                : "Ketik model laptop, merek, atau topik..."
            }
            className="h-12 w-full rounded-full border border-border bg-white pr-4 pl-11 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>
        <Button type="submit" variant="primary" size="md">
          {isEn ? "Search" : "Cari"}
        </Button>
      </form>

      {q ? (
        <div className="space-y-10">
          {/* Produk */}
          <section className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#111827]">
              <Laptop className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>
                {isEn ? "Products" : "Produk"} ({matchedProducts.length})
              </span>
            </h2>
            {matchedProducts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {isEn
                  ? "No matching products found."
                  : "Belum ada produk yang cocok dengan kata kunci tersebut."}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {matchedProducts.slice(0, 12).map((item) => (
                  <Card key={item.id} className="vcom-elev-1 border-border/80">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-muted-foreground uppercase">
                          {item.brand}
                        </span>
                        <Badge variant="secondary">{item.badge}</Badge>
                      </div>
                      <CardTitle className="text-base">
                        <Link
                          href={item.href}
                          className="hover:text-primary"
                        >
                          {item.name}
                        </Link>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Link
                        href={item.href}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        <span>{isEn ? "View detail" : "Lihat detail"}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Artikel */}
          <section className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#111827]">
              <BookOpen className="h-5 w-5 text-orange-500" aria-hidden="true" />
              <span>
                {isEn ? "News & Articles" : "Berita & Artikel"} (
                {matchedPosts.length})
              </span>
            </h2>
            {matchedPosts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {isEn
                  ? "No matching articles found."
                  : "Belum ada artikel yang cocok dengan kata kunci tersebut."}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {matchedPosts.map((post) => (
                  <Card key={post.id} className="vcom-elev-1 border-border/80">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">
                        <Link
                          href={`/blog/${post.slug}`}
                          className="hover:text-primary"
                        >
                          {post.title}
                        </Link>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {post.excerpt}
                      </p>
                      <Link
                        href={`/blog/${post.slug}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:underline"
                      >
                        <span>{isEn ? "Read article" : "Baca artikel"}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
