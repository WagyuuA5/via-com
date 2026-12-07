import { adminPath } from "@/lib/surface";
import { PageHeader } from "@/components/admin/page-header";
import { CategoryManager } from "@/features/admin/components/category-manager";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminCategories } from "@/features/admin/queries";

export default async function AdminKategoriPage() {
  await requireAdmin();
  const categories = await getAdminCategories();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kategori Produk"
        description="Kelola kategori induk, sub-kategori, urutan tampil, dan status aktif."
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Kategori" },
        ]}
      />

      <CategoryManager categories={categories} />
    </div>
  );
}
