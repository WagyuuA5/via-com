import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { OrderDetailClient } from "@/features/admin/components/order-detail-client";
import { requireAdmin } from "@/features/admin/guard";
import {
  getAdminDeliverySchedule,
  getAdminOrderDetail,
} from "@/features/admin/queries-9b";

type PageProps = { params: Promise<{ id: string }> };

export default async function AdminOrderDetailPage({ params }: PageProps) {
  await requireAdmin();
  const { id } = await params;

  const [order, schedule] = await Promise.all([
    getAdminOrderDetail(id),
    getAdminDeliverySchedule(),
  ]);

  if (!order) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Pesanan ${order.orderNumber}`}
        description={`Pelanggan: ${order.customerName} (${order.customerEmail})`}
        breadcrumbs={[
          { label: "Dashboard", href: "/admin" },
          { label: "Pesanan B2C", href: "/admin/pesanan" },
          { label: order.orderNumber },
        ]}
      />
      <OrderDetailClient order={order} schedule={schedule} />
    </div>
  );
}
