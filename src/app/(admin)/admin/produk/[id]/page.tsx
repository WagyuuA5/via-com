import { adminPath } from "@/lib/surface";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { ProductEditorForm } from "@/features/admin/components/product-editor-form";
import { requireAdmin } from "@/features/admin/guard";
import {
  getAdminCategories,
  getAdminProductDetail,
} from "@/features/admin/queries";
import { Button } from "@/components/ui/button";

export default async function AdminProdukDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const [detail, categories] = await Promise.all([
    getAdminProductDetail(id),
    getAdminCategories(),
  ]);

  if (!detail) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Ubah: ${detail.product.name}`}
        description={`Slug: ${detail.product.slug}`}
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Produk & Stok", href: adminPath("/produk") },
          { label: detail.product.name },
        ]}
        actions={
          <Button variant="outline" size="md" asChild>
            <Link href={adminPath(`/produk/${id}/stok`)}>Kelola & Riwayat Stok</Link>
          </Button>
        }
      />

      <ProductEditorForm
        initialProduct={detail.product}
        categories={categories}
        hasReferences={detail.hasReferences}
      />
    </div>
  );
}
