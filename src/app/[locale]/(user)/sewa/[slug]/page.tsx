import type { Metadata } from "next";
import { notFound } from "next/navigation";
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
  const { slug } = await params;
  const product = await getProductDetailBySlug("rent", slug);
  if (!product) {
    return { title: "Produk Tidak Ditemukan" };
  }

  const desc =
    product.description ??
    `Sewa ${product.name} (${summarizeSpecs(product.specs)}) untuk kebutuhan korporat di V-com.`;

  return {
    title: `Sewa ${product.name}`,
    description: desc,
    openGraph: {
      title: `Sewa ${product.name} | V-com`,
      description: desc,
      url: `${env.appUrl}/sewa/${product.slug}`,
      type: "website",
    },
  };
}

export default async function SewaDetailPage({ params }: DetailPageProps) {
  const { slug } = await params;
  const product = await getProductDetailBySlug("rent", slug);

  if (!product) {
    notFound();
  }

  const similarProducts = await getSimilarProducts(
    "rent",
    product.category?.id ?? null,
    product.id,
    4
  );

  return (
    <ProductDetailView
      mode="rent"
      product={product}
      similarProducts={similarProducts}
    />
  );
}
