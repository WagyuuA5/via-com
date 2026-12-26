import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock } from "lucide-react";
import { ScrollProgress } from "@/components/motion/scroll-progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CopyLinkButton } from "@/features/blog/components/copy-link-button";
import { SafeMarkdown } from "@/features/blog/components/safe-markdown";
import {
  getAllPublishedPostSlugs,
  getPublishedPostBySlug,
  getRelatedPosts,
} from "@/features/blog/queries";
import {
  estimateReadingMinutes,
  extractMarkdownHeadings,
} from "@/features/blog/utils";
import { formatOrderDate } from "@/features/orders/utils";
import { buildPageAlternates } from "@/features/seo/alternates";
import { env } from "@/lib/env";
import { Link } from "@/lib/i18n/navigation";
import { getPublicSiteSettings } from "@/lib/public-settings";

export const revalidate = 300;

export async function generateStaticParams() {
  const rows = await getAllPublishedPostSlugs();
  return rows.map((r) => ({ locale: r.locale, slug: r.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const safeLocale = locale === "en" ? "en" : "id";
  const post = await getPublishedPostBySlug(safeLocale, slug);
  if (!post) return {};

  return {
    title: post.seoTitle || post.title,
    description: post.seoDescription || post.excerpt,
    alternates: buildPageAlternates(`/blog/${post.slug}`, safeLocale),
    openGraph: {
      title: post.seoTitle || post.title,
      description: post.seoDescription || post.excerpt,
      type: "article",
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
    },
  };
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const safeLocale = locale === "en" ? "en" : "id";
  const isEn = safeLocale === "en";

  const post = await getPublishedPostBySlug(safeLocale, slug);
  if (!post) notFound();

  const [related, settings] = await Promise.all([
    getRelatedPosts(safeLocale, post.id),
    getPublicSiteSettings(),
  ]);
  const headings = extractMarkdownHeadings(post.contentMd);
  const readingMinutes = estimateReadingMinutes(post.contentMd);

  const canonicalUrl = `${env.siteUrl}${isEn ? "/en" : ""}/blog/${post.slug}`;

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    inLanguage: safeLocale,
    mainEntityOfPage: canonicalUrl,
    publisher: {
      "@type": "Organization",
      name: settings.companyLegalName,
      url: env.siteUrl,
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Beranda",
        item: `${env.siteUrl}${isEn ? "/en" : "/"}`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Blog",
        item: `${env.siteUrl}${isEn ? "/en" : ""}/blog`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: post.title,
        item: canonicalUrl,
      },
    ],
  };

  return (
    <article className="vcom-container max-w-4xl py-8 sm:py-12 space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <ScrollProgress />
      <div className="space-y-4">
        <Button variant="ghost" size="sm" asChild className="-ml-3">
          <Link href="/blog">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{isEn ? "Back to Blog" : "Kembali ke Blog"}</span>
          </Link>
        </Button>

        <div className="flex flex-wrap gap-1.5">
          {post.tags.map((tg) => (
            <Badge key={tg} variant="secondary">
              #{tg}
            </Badge>
          ))}
        </div>

        <h1 className="vcom-h1 font-bold tracking-tight text-foreground">
          {post.title}
        </h1>

        <p className="text-base text-muted-foreground">{post.excerpt}</p>

        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-4">
            <span>{formatOrderDate(post.publishedAt)}</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {readingMinutes} {isEn ? "min read" : "menit baca"}
            </span>
          </div>
          <CopyLinkButton label={isEn ? "Copy Link" : "Salin Tautan"} />
        </div>
      </div>

      {/* Daftar Isi otomatis */}
      {headings.length > 0 ? (
        <nav
          aria-label={isEn ? "Table of contents" : "Daftar isi"}
          className="rounded-2xl border border-border bg-muted/30 p-4 sm:p-5 space-y-2"
        >
          <p className="text-xs font-bold uppercase tracking-wide text-foreground">
            {isEn ? "Table of Contents" : "Daftar Isi"}
          </p>
          <ul className="space-y-1.5 text-sm">
            {headings.map((h) => (
              <li key={h.id} className={h.level === 3 ? "pl-4" : ""}>
                <a
                  href={`#${h.id}`}
                  className="text-muted-foreground hover:text-primary hover:underline"
                >
                  {h.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      {/* Konten Markdown Aman (react-markdown + rehype-sanitize) */}
      <SafeMarkdown content={post.contentMd} />

      {/* CTA ke /penawaran */}
      <section className="rounded-3xl border border-primary/25 bg-surface-subtle/60 p-6 sm:p-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-foreground">
            {isEn
              ? "Need laptops or workstations for your team?"
              : "Butuh laptop atau workstation untuk tim perusahaan Anda?"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {isEn
              ? "Submit a corporate rental request and receive a tailored quotation."
              : "Ajukan permintaan penawaran sewa korporat sesuai jumlah unit dan durasi proyek Anda."}
          </p>
        </div>
        <Button variant="primary" size="lg" asChild>
          <Link href="/penawaran">
            {isEn ? "Request Quote" : "Ajukan Penawaran"}
          </Link>
        </Button>
      </section>

      {/* Artikel Terkait */}
      {related.length > 0 ? (
        <section className="space-y-4 border-t border-border pt-8">
          <h2 className="vcom-h2 font-bold text-foreground">
            {isEn ? "Related Articles" : "Artikel Terkait"}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {related.map((item) => (
              <Card key={item.id} className="border-border/80">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm leading-snug">
                    <Link
                      href={`/blog/${item.slug}`}
                      className="hover:text-primary"
                    >
                      {item.title}
                    </Link>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {item.excerpt}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
