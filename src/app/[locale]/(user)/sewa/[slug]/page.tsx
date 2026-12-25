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
  const slugs = await getActiveProductSlugs("rent");
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: DetailPageProps): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([
    params,
    getLocale() as Promise<AppLocale>,
  ]);
  const product = await getProductDetailBySlug("rent", slug, locale);
  if (!product) {
    notFound();
  }

  const prefix = locale === "en" ? "Rent" : "Sewa";
  const desc =
    product.description ??
    (locale === "en"
      ? `Rent ${product.name} (${summarizeSpecs(product.specs)}) for corporate needs at Via Computama.`
      : `Sewa ${product.name} (${summarizeSpecs(product.specs)}) untuk kebutuhan korporat di Via Computama.`);

  return {
    title: `${prefix} ${product.name}`,
    description: desc,
    alternates: {
      canonical: `/sewa/${product.slug}`,
      languages: {
        id: `/sewa/${product.slug}`,
        en: `/en/sewa/${product.slug}`,
        "x-default": `/sewa/${product.slug}`,
      },
    },
    openGraph: {
      title: `${prefix} ${product.name} | Via Computama`,
      description: desc,
      url: `${env.appUrl}${locale === "en" ? "/en" : ""}/sewa/${product.slug}`,
      type: "website",
    },
  };
}

export default async function SewaDetailPage({ params }: DetailPageProps) {
  const [{ slug }, locale] = await Promise.all([
    params,
    getLocale() as Promise<AppLocale>,
  ]);
  const product = await getProductDetailBySlug("rent", slug, locale);

  if (!product) {
    notFound();
  }

  const similarProducts = await getSimilarProducts(
    "rent",
    product.category?.id ?? null,
    product.id,
    4,
    locale
  );

  return (
    <ProductDetailView
      mode="rent"
      product={product}
      similarProducts={similarProducts}
    />
  );
}
