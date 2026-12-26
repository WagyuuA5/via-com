import { adminPath } from "@/lib/surface";
import { PageHeader } from "@/components/admin/page-header";
import { DeliveryAdminClient } from "@/features/admin/components/delivery-admin-client";
import { requireAdmin } from "@/features/admin/guard";
import {
  getAdminDeliveryBoard,
  getAdminDeliverySchedule,
  getAdminDeliveryZones,
} from "@/features/admin/queries-9b";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminDeliveryPage({ searchParams }: PageProps) {
  await requireAdmin();
  const sp = await searchParams;
  const pick = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
  };

  const initialTab = pick("tab") === "zones" ? "zones" : "board";
  const dateFrom = pick("dateFrom");
  const dateTo = pick("dateTo");
  const city = pick("city") || "all";

  const [zones, boardOrders, schedule] = await Promise.all([
    getAdminDeliveryZones(),
    getAdminDeliveryBoard({ dateFrom, dateTo, city }),
    getAdminDeliverySchedule(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengantaran & Zona Jabodetabek"
        description="Kelola zona ongkos kirim, konfirmasi papan jadwal pengantaran harian, dan cetak surat jalan tanpa data pembayaran."
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Pengantaran" },
        ]}
      />
      <DeliveryAdminClient
        zones={zones}
        boardOrders={boardOrders}
        schedule={schedule}
        initialTab={initialTab}
        filters={{ dateFrom, dateTo, city }}
      />
    </div>
  );
}
