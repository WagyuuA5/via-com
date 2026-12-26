import { adminPath } from "@/lib/surface";
import Link from "next/link";
import { Plus } from "lucide-react";
import { DataTable, FilterBar } from "@/components/admin/data-table";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/features/catalog/utils";
import { requireAdmin } from "@/features/admin/guard";
import {
  getAdminCategories,
  getAdminProductsList,
} from "@/features/admin/queries";
import type { AdminProductRow } from "@/features/admin/types";

export default async function AdminProdukPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    mode?: string;
    active?: string;
    lowStock?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  await requireAdmin();
  const params = await searchParams;

  const filter = {
    q: params.q ?? "",
    category: params.category ?? "",
    mode:
      params.mode === "rent" || params.mode === "sale"
        ? (params.mode as "rent" | "sale")
        : ("all" as const),
    active:
      params.active === "active" || params.active === "inactive"
        ? (params.active as "active" | "inactive")
        : ("all" as const),
    lowStock: params.lowStock === "1",
    sort:
      params.sort === "name_asc" || params.sort === "sale_price_asc"
        ? (params.sort as "name_asc" | "sale_price_asc")
        : ("updated_desc" as const),
    page: Math.max(1, Number(params.page) || 1),
  };

  const [list, categories] = await Promise.all([
    getAdminProductsList(filter),
    getAdminCategories(),
  ]);

  const buildPageHref = (nextPage: number) => {
    const sp = new URLSearchParams();
    if (filter.q) sp.set("q", filter.q);
    if (filter.category) sp.set("category", filter.category);
    if (filter.mode !== "all") sp.set("mode", filter.mode);
    if (filter.active !== "all") sp.set("active", filter.active);
    if (filter.lowStock) sp.set("lowStock", "1");
    if (filter.sort !== "updated_desc") sp.set("sort", filter.sort);
    sp.set("page", String(nextPage));
    return adminPath(`/produk?${sp.toString()}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Produk & Stok"
        description="Kelola daftar laptop, PC, harga jual/sewa, gambar, serta penyesuaian stok."
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Produk & Stok" },
        ]}
        actions={
          <Button variant="primary" size="md" asChild>
            <Link href={adminPath("/produk/baru")}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Produk</span>
            </Link>
          </Button>
        }
      />

      <form method="GET" action={adminPath("/produk")}>
        <FilterBar>
          <div className="min-w-[200px] flex-1 space-y-1">
            <label htmlFor="f-q" className="text-xs font-medium text-muted-foreground">
              Cari Nama / Merek / Slug
            </label>
            <Input
              id="f-q"
              name="q"
              defaultValue={filter.q}
              placeholder="ThinkPad, Apple, dll..."
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="f-cat" className="text-xs font-medium text-muted-foreground">
              Kategori
            </label>
            <select
              id="f-cat"
              name="category"
              defaultValue={filter.category}
              className="flex h-11 rounded-xl border border-border bg-surface px-3 text-sm"
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="f-mode" className="text-xs font-medium text-muted-foreground">
              Jenis
            </label>
            <select
              id="f-mode"
              name="mode"
              defaultValue={filter.mode}
              className="flex h-11 rounded-xl border border-border bg-surface px-3 text-sm"
            >
              <option value="all">Semua</option>
              <option value="rent">Sewa (B2B)</option>
              <option value="sale">Jual (B2C)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="f-active" className="text-xs font-medium text-muted-foreground">
              Status
            </label>
            <select
              id="f-active"
              name="active"
              defaultValue={filter.active}
              className="flex h-11 rounded-xl border border-border bg-surface px-3 text-sm"
            >
              <option value="all">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </div>

          <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-border px-3 text-xs font-medium">
            <input
              type="checkbox"
              name="lowStock"
              value="1"
              defaultChecked={filter.lowStock}
            />
            <span>Stok Rendah (≤ {list.lowStockThreshold})</span>
          </label>

          <Button type="submit" variant="primary" size="md">
            Terapkan
          </Button>
        </FilterBar>
      </form>

      <DataTable<AdminProductRow>
        rows={list.items}
        rowKey={(p) => p.id}
        page={list.page}
        pageSize={list.pageSize}
        total={list.total}
        buildPageHref={buildPageHref}
        columns={[
          {
            key: "name",
            header: "Produk",
            render: (p) => (
              <div>
                <Link
                  href={adminPath(`/produk/${p.id}`)}
                  className="font-semibold text-foreground hover:text-primary hover:underline"
                >
                  {p.name}
                </Link>
                <p className="font-mono text-xs text-muted-foreground">
                  {p.brand} · {p.slug}
                </p>
              </div>
            ),
          },
          {
            key: "cat",
            header: "Kategori",
            render: (p) => (
              <span className="text-xs text-muted-foreground">
                {p.categoryName ?? "-"}
              </span>
            ),
          },
          {
            key: "modes",
            header: "Harga & Stok",
            render: (p) => (
              <div className="space-y-0.5 text-xs">
                {p.isForRent ? (
                  <p>
                    Sewa: {formatRupiah(p.pricePerMonth ?? 0)}/bln ·{" "}
                    <strong>
                      {p.stockAvailable}/{p.stockTotal}
                    </strong>
                  </p>
                ) : null}
                {p.isForSale ? (
                  <p>
                    Jual: {formatRupiah(p.salePrice ?? 0)} ·{" "}
                    <strong>{p.stockSale} unit</strong>
                  </p>
                ) : null}
              </div>
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (p) => {
              const isLow =
                (p.isForSale && p.stockSale <= list.lowStockThreshold) ||
                (p.isForRent && p.stockAvailable <= list.lowStockThreshold);
              return (
                <div className="flex flex-wrap gap-1">
                  <StatusBadge active={p.isActive} />
                  {isLow ? <Badge variant="warning">Stok Rendah</Badge> : null}
                </div>
              );
            },
          },
          {
            key: "actions",
            header: "Aksi",
            className: "text-right",
            render: (p) => (
              <div className="inline-flex gap-1.5">
                <Button variant="outline" size="sm" asChild>
                  <Link href={adminPath(`/produk/${p.id}`)}>Ubah</Link>
                </Button>
                <Button variant="ghost" size="sm" asChild>
                  <Link href={adminPath(`/produk/${p.id}/stok`)}>Stok</Link>
                </Button>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
