import { PageHeader } from "@/components/admin/page-header";
import { ProductEditorForm } from "@/features/admin/components/product-editor-form";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminCategories } from "@/features/admin/queries";

export default async function AdminProdukBaruPage() {
  await requireAdmin();
  const categories = await getAdminCategories();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tambah Produk Baru"
        description="Lengkapi detail produk, spesifikasi, gambar, serta harga & stok jual/sewa."
        breadcrumbs={[
          { label: "Dashboard", href: "/admin" },
          { label: "Produk & Stok", href: "/admin/produk" },
          { label: "Tambah Baru" },
        ]}
      />

      <ProductEditorForm
        initialProduct={null}
        categories={categories}
        hasReferences={false}
      />
    </div>
  );
}
