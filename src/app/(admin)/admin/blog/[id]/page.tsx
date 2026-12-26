import { adminPath } from "@/lib/surface";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminPostById } from "@/features/admin/queries-9c";
import { BlogEditorClient } from "@/features/admin/components/blog-editor-client";

export default async function AdminBlogEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const post = await getAdminPostById(id);
  if (!post) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Sunting: ${post.title}`}
        description={`Slug: /${post.locale}/blog/${post.slug}`}
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Blog CMS", href: adminPath("/blog") },
          { label: post.slug },
        ]}
      />
      <BlogEditorClient
        initial={{
          id: post.id,
          locale: post.locale as "id" | "en",
          slug: post.slug,
          title: post.title,
          excerpt: post.excerpt,
          content_md: post.content_md,
          cover_image_path: post.cover_image_path,
          tags: post.tags ?? [],
          status: post.status as "draft" | "published",
          published_at: post.published_at,
          seo_title: post.seo_title,
          seo_description: post.seo_description,
        }}
      />
    </div>
  );
}
