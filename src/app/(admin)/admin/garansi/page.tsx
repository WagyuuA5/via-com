import { adminPath } from "@/lib/surface";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireAdmin } from "@/features/admin/guard";
import { listAdminWarranties } from "@/features/admin/queries-9c";
import { WarrantiesClient } from "@/features/admin/components/warranties-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminWarrantiesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = typeof sp.status === "string" ? sp.status : "all";
  const expiring30d = sp.expiring === "1";
  const page = typeof sp.page === "string" ? Math.max(1, Number(sp.page) || 1) : 1;

  const { rows, total, pageSize } = await listAdminWarranties({
    q,
    status,
    expiring30d,
    page,
  });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manajemen Garansi"
        description="Cari nomor seri, pantau garansi yang hampir berakhir, ubah status, atau perpanjang masa berlaku."
        breadcrumbs={[{ label: "Dashboard", href: adminPath("/") }, { label: "Garansi" }]}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild size="sm" variant={!expiring30d && status === "all" ? "primary" : "outline"}>
          <Link href={adminPath("/garansi")}>Semua</Link>
        </Button>
        <Button asChild size="sm" variant={expiring30d ? "primary" : "outline"}>
          <Link href={adminPath("/garansi?expiring=1")}>Kedaluwarsa ≤ 30 Hari</Link>
        </Button>
        <Button asChild size="sm" variant={status === "active" && !expiring30d ? "primary" : "outline"}>
          <Link href={adminPath("/garansi?status=active")}>Aktif</Link>
        </Button>
        <Button asChild size="sm" variant={status === "claimed" ? "primary" : "outline"}>
          <Link href={adminPath("/garansi?status=claimed")}>Diklaim</Link>
        </Button>
        <Button asChild size="sm" variant={status === "void" ? "primary" : "outline"}>
          <Link href={adminPath("/garansi?status=void")}>Void</Link>
        </Button>
      </div>

      <form className="flex flex-wrap items-center gap-2" method="get">
        <Input
          name="q"
          defaultValue={q}
          placeholder="Cari nomor seri..."
          className="max-w-xs"
        />
        <Button type="submit" size="sm">
          Cari
        </Button>
      </form>

      <WarrantiesClient rows={rows as never[]} />

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Halaman {page} dari {totalPages} ({total} garansi)
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Button asChild size="sm" variant="outline">
                <Link href={adminPath(`/garansi?page=${page - 1}`)}>Sebelumnya</Link>
              </Button>
            )}
            {page < totalPages && (
              <Button asChild size="sm" variant="outline">
                <Link href={adminPath(`/garansi?page=${page + 1}`)}>Berikutnya</Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
