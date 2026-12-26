import { adminPath } from "@/lib/surface";
import { PageHeader } from "@/components/admin/page-header";
import { OrdersListClient } from "@/features/admin/components/orders-list-client";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminOrdersList } from "@/features/admin/queries-9b";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminOrdersListPage({ searchParams }: PageProps) {
  await requireAdmin();
  const sp = await searchParams;
  const pick = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
  };

  const search = pick("search");
  const status = pick("status") || "all";
  const paymentStatus = pick("paymentStatus") || "all";
  const tab = pick("tab") || "all";
  const dateFrom = pick("dateFrom");
  const dateTo = pick("dateTo");
  const page = Math.max(1, Number(pick("page")) || 1);
  const pageSize = 20;

  const { items, total, tabCounts } = await getAdminOrdersList({
    search,
    status,
    paymentStatus,
    tab,
    dateFrom,
    dateTo,
    page,
    pageSize,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manajemen Pesanan B2C"
        description="Verifikasi bukti transfer manual, konfirmasi jadwal kirim, perbarui resi pengiriman, dan kelola pembatalan/refund."
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Pesanan B2C" },
        ]}
      />
      <OrdersListClient
        items={items}
        total={total}
        page={page}
        pageSize={pageSize}
        tabCounts={tabCounts}
        filters={{ search, status, paymentStatus, tab, dateFrom, dateTo }}
      />
    </div>
  );
}
