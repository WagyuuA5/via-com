import { adminPath } from "@/lib/surface";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { RfqDetailClient } from "@/features/admin/components/rfq-detail-client";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminSettingsData } from "@/features/admin/queries";
import { getAdminRfqDetail } from "@/features/admin/queries-9b";

type PageProps = { params: Promise<{ id: string }> };

export default async function AdminRfqDetailPage({ params }: PageProps) {
  await requireAdmin();
  const { id } = await params;

  const [rfq, { settings }] = await Promise.all([
    getAdminRfqDetail(id),
    getAdminSettingsData(),
  ]);

  if (!rfq) notFound();

  const defaultDays = Number(settings.rfq_quote_validity_days?.value) || 14;
  const target = new Date();
  target.setDate(target.getDate() + defaultDays);
  const defaultValidUntil = target.toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Detail RFQ ${rfq.rfqNumber}`}
        description={`${rfq.companyName} · Diajukan oleh ${rfq.contactName}`}
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "RFQ Sewa", href: adminPath("/rfq") },
          { label: rfq.rfqNumber },
        ]}
      />
      <RfqDetailClient rfq={rfq} defaultValidUntil={defaultValidUntil} />
    </div>
  );
}
