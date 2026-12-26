import { adminPath } from "@/lib/surface";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminServiceTicketDetail } from "@/features/admin/queries-9c";
import { ServiceDetailClient } from "@/features/admin/components/service-detail-client";

export default async function AdminServiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const detail = await getAdminServiceTicketDetail(id);
  if (!detail) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Tiket ${detail.ticket.ticket_number}`}
        description={`${detail.ticket.brand} ${detail.ticket.model ?? detail.ticket.device_type} — status: ${detail.ticket.status}`}
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Tiket Servis", href: adminPath("/servis") },
          { label: detail.ticket.ticket_number },
        ]}
      />
      <ServiceDetailClient
        ticket={detail.ticket}
        events={detail.events}
        warranty={detail.warranty}
        signedPhotos={detail.signedPhotos}
      />
    </div>
  );
}
