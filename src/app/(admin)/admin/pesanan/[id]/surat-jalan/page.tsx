import { adminPath } from "@/lib/surface";
import { notFound } from "next/navigation";
import { DeliveryNotePrintView } from "@/features/admin/components/delivery-note-print";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminOrderDetail } from "@/features/admin/queries-9b";
import { getPublicSiteSettings } from "@/lib/public-settings";

type PageProps = { params: Promise<{ id: string }> };

export default async function AdminOrderDeliveryNotePage({ params }: PageProps) {
  await requireAdmin();
  const { id } = await params;

  const [order, settings] = await Promise.all([
    getAdminOrderDetail(id),
    getPublicSiteSettings(),
  ]);

  if (!order) notFound();

  return (
    <DeliveryNotePrintView
      orders={[order]}
      title="SURAT JALAN PENGIRIMAN"
      backHref={adminPath(`/pesanan/${order.id}`)}
      backLabel="Kembali ke Detail Pesanan"
      companyLegalName={settings.companyLegalName}
    />
  );
}
