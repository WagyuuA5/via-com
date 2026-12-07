import { adminPath } from "@/lib/surface";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { OrderDetailClient } from "@/features/admin/components/order-detail-client";
import { OrderWarrantyRegister } from "@/features/admin/components/order-warranty-register";
import { requireAdmin } from "@/features/admin/guard";
import {
  getAdminDeliverySchedule,
  getAdminOrderDetail,
} from "@/features/admin/queries-9b";
import { createClient } from "@/lib/supabase/server";

type PageProps = { params: Promise<{ id: string }> };

export default async function AdminOrderDetailPage({ params }: PageProps) {
  await requireAdmin();
  const { id } = await params;

  const [order, schedule] = await Promise.all([
    getAdminOrderDetail(id),
    getAdminDeliverySchedule(),
  ]);

  if (!order) notFound();

  let existingSerials: Array<{ serial_number: string; end_date: string; status: string }> = [];
  let defaultMonths: number | null = null;
  if (order.status === "delivered") {
    const supabase = await createClient();
    const [wrRes, cfgRes] = await Promise.all([
      supabase
        .from("warranties")
        .select("serial_number, end_date, status")
        .eq("order_id", order.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("app_settings")
        .select("value")
        .eq("key", "warranty_config")
        .maybeSingle(),
    ]);
    existingSerials = wrRes.data ?? [];
    const cfgRow = cfgRes.data as unknown as { value?: { default_months?: number | null } } | null;
    const rawMonths = cfgRow?.value?.default_months;
    defaultMonths = typeof rawMonths === "number" ? rawMonths : null;
  }

  const deliveredDateIso = order.deliveredAt
    ? new Date(order.deliveredAt).toLocaleDateString("en-CA", {
        timeZone: "Asia/Jakarta",
      })
    : new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Pesanan ${order.orderNumber}`}
        description={`Pelanggan: ${order.customerName} (${order.customerEmail})`}
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Pesanan B2C", href: adminPath("/pesanan") },
          { label: order.orderNumber },
        ]}
      />
      <OrderDetailClient order={order} schedule={schedule} />
      {order.status === "delivered" && (
        <OrderWarrantyRegister
          orderId={order.id}
          deliveredDateIso={deliveredDateIso}
          defaultMonths={defaultMonths}
          items={order.items.map((it) => ({
            id: it.id,
            name_snapshot: it.nameSnapshot,
            qty: it.qty,
          }))}
          existingSerials={existingSerials}
        />
      )}
    </div>
  );
}
