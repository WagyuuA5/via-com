import { adminPath } from "@/lib/surface";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/features/admin/guard";
import { BlogEditorClient } from "@/features/admin/components/blog-editor-client";

export default async function AdminBlogNewPage() {
  await requireAdmin();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Buat Artikel Baru"
        description="Tulis artikel markdown dengan pratinjau aman yang sama dengan situs publik."
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Blog CMS", href: adminPath("/blog") },
          { label: "Baru" },
        ]}
      />
      <BlogEditorClient />
    </div>
  );
}
