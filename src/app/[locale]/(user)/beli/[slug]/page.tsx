import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/constants";
import { ProductDetailView } from "@/features/catalog/components/product-detail-view";
import {
  getActiveProductSlugs,
  getProductDetailBySlug,
  getSimilarProducts,
} from "@/features/catalog/queries";
import { summarizeSpecs } from "@/features/catalog/utils";
import { env } from "@/lib/env";

export const revalidate = 60;

type DetailPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  const slugs = await getActiveProductSlugs("buy");
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: DetailPageProps): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([
    params,
    getLocale() as Promise<AppLocale>,
  ]);
  const product = await getProductDetailBySlug("buy", slug, locale);
  if (!product) {
    notFound();
  }

  const prefix = locale === "en" ? "Buy" : "Beli";
  const desc =
    product.description ??
    (locale === "en"
      ? `Buy ${product.name} (${summarizeSpecs(product.specs)}) with official warranty at Via Computama.`
      : `Beli ${product.name} (${summarizeSpecs(product.specs)}) bergaransi resmi di Via Computama.`);

  return {
    title: `${prefix} ${product.name}`,
    description: desc,
    alternates: {
      canonical: `/beli/${product.slug}`,
      languages: {
        id: `/beli/${product.slug}`,
        en: `/en/beli/${product.slug}`,
        "x-default": `/beli/${product.slug}`,
      },
    },
    openGraph: {
      title: `${prefix} ${product.name} | Via Computama`,
      description: desc,
      url: `${env.appUrl}${locale === "en" ? "/en" : ""}/beli/${product.slug}`,
      type: "website",
    },
  };
}

export default async function BeliDetailPage({ params }: DetailPageProps) {
  const [{ slug }, locale] = await Promise.all([
    params,
    getLocale() as Promise<AppLocale>,
  ]);
  const product = await getProductDetailBySlug("buy", slug, locale);

  if (!product) {
    notFound();
  }

  const similarProducts = await getSimilarProducts(
    "buy",
    product.category?.id ?? null,
    product.id,
    4,
    locale
  );

  return (
    <ProductDetailView
      mode="buy"
      product={product}
      similarProducts={similarProducts}
    />
  );
}
