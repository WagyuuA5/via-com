import { adminPath } from "@/lib/surface";
import { DeliveryNotePrintView } from "@/features/admin/components/delivery-note-print";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminDeliveryBoard } from "@/features/admin/queries-9b";
import { getPublicSiteSettings } from "@/lib/public-settings";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminDailyDeliveryPrintPage({
  searchParams,
}: PageProps) {
  await requireAdmin();
  const sp = await searchParams;
  const rawDate = Array.isArray(sp.date) ? sp.date[0] : sp.date;
  const targetDate =
    rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? rawDate
      : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
          new Date()
        );

  const [orders, settings] = await Promise.all([
    getAdminDeliveryBoard({ dateFrom: targetDate, dateTo: targetDate }),
    getPublicSiteSettings(),
  ]);

  return (
    <DeliveryNotePrintView
      orders={orders}
      title="DAFTAR PENGIRIMAN HARIAN"
      subtitle={`Tanggal: ${targetDate} · Total ${orders.length} pengiriman`}
      backHref={adminPath("/pengantaran?tab=board")}
      backLabel="Kembali ke Papan Pengantaran"
      companyLegalName={settings.companyLegalName}
    />
  );
}
