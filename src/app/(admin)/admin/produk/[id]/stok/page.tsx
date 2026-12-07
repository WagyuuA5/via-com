import { adminPath } from "@/lib/surface";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { StockAdjustPanel } from "@/features/admin/components/stock-adjust-panel";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminProductDetail } from "@/features/admin/queries";

export default async function AdminProdukStokPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const detail = await getAdminProductDetail(id);
  if (!detail) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Stok: ${detail.product.name}`}
        description="Sesuaikan stok jual/sewa dan pantau riwayat pergerakan stok."
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Produk & Stok", href: adminPath("/produk") },
          { label: detail.product.name, href: adminPath(`/produk/${id}`) },
          { label: "Riwayat Stok" },
        ]}
      />

      <StockAdjustPanel
        productId={detail.product.id}
        isForSale={detail.product.isForSale}
        isForRent={detail.product.isForRent}
        stockSale={detail.product.stockSale}
        stockAvailable={detail.product.stockAvailable}
        stockTotal={detail.product.stockTotal}
        movements={detail.movements}
      />
    </div>
  );
}
