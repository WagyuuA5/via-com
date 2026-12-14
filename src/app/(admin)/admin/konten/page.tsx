import { PageHeader } from "@/components/admin/page-header";
import { SiteContentManager } from "@/features/admin/components/site-content-manager";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminSiteContentData } from "@/features/admin/queries-11c";
import { adminPath, publicUrl } from "@/lib/surface";

export default async function AdminKontenPage() {
  await requireAdmin();
  const data = await getAdminSiteContentData();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Konten Situs"
        description="Atur banner pengumuman, hero beranda, FAQ, logo klien, testimoni, dan produk unggulan tanpa mengubah kode."
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Konten Situs" },
        ]}
      />

      <SiteContentManager data={data} publicSiteOrigin={publicUrl("/")} />
    </div>
  );
}
