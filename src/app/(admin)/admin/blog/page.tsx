import { adminPath } from "@/lib/surface";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireAdmin } from "@/features/admin/guard";
import { listAdminPosts } from "@/features/admin/queries-9c";
import { formatOrderDateTime } from "@/features/orders/utils";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminBlogListPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = typeof sp.status === "string" ? sp.status : "all";
  const locale = typeof sp.locale === "string" ? sp.locale : "all";

  const { rows } = await listAdminPosts({ q, status, locale });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Blog CMS"
        description="Kelola artikel panduan & berita (mendukung pratinjau markdown aman, SEO, dan penjadwalan)."
        breadcrumbs={[{ label: "Dashboard", href: adminPath("/") }, { label: "Blog CMS" }]}
        actions={
          <Button asChild size="sm">
            <Link href={adminPath("/blog/baru")}>
              <Plus className="mr-1.5 h-4 w-4" />
              Artikel Baru
            </Link>
          </Button>
        }
      />

      <form className="flex flex-wrap items-center gap-2" method="get">
        <Input
          name="q"
          defaultValue={q}
          placeholder="Cari judul atau slug..."
          className="max-w-xs"
        />
        <select
          name="status"
          defaultValue={status}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">Semua Status</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
        </select>
        <select
          name="locale"
          defaultValue={locale}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">Semua Bahasa</option>
          <option value="id">ID</option>
          <option value="en">EN</option>
        </select>
        <Button type="submit" size="sm">
          Filter
        </Button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Judul & Slug</th>
              <th className="px-4 py-3">Bahasa</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Jadwal / Terbit</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                  Belum ada artikel.
                </td>
              </tr>
            ) : (
              rows.map((p) => {
                const isScheduled =
                  p.status === "published" &&
                  p.published_at &&
                  new Date(p.published_at).getTime() > Date.now();
                return (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{p.title}</p>
                      <p className="font-mono text-xs text-muted-foreground">/{p.locale}/blog/{p.slug}</p>
                    </td>
                    <td className="px-4 py-3 uppercase text-xs">{p.locale}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          isScheduled
                            ? "warning"
                            : p.status === "published"
                              ? "success"
                              : "secondary"
                        }
                      >
                        {isScheduled ? "Terjadwal" : p.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {p.published_at ? formatOrderDateTime(p.published_at) : "-"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button asChild size="sm" variant="outline">
                        <Link href={adminPath(`/blog/${p.id}`)}>Sunting</Link>
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
