import { adminPath } from "@/lib/surface";
import { PageHeader } from "@/components/admin/page-header";
import { AuditLogsClient } from "@/features/admin/components/audit-logs-client";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminAuditLogs } from "@/features/admin/queries-9b";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminAuditLogsPage({ searchParams }: PageProps) {
  await requireAdmin();
  const sp = await searchParams;
  const pick = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
  };

  const action = pick("action");
  const entityType = pick("entityType") || "all";
  const actorId = pick("actorId") || "all";
  const dateFrom = pick("dateFrom");
  const dateTo = pick("dateTo");
  const page = Math.max(1, Number(pick("page")) || 1);
  const pageSize = 25;

  const { items, total, actors } = await getAdminAuditLogs({
    action,
    entityType,
    actorId,
    dateFrom,
    dateTo,
    page,
    pageSize,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Log Audit Admin"
        description="Catatan permanen (append-only) seluruh perubahan penting oleh admin. Field sensitif disaring otomatis."
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Log Audit" },
        ]}
      />
      <AuditLogsClient
        items={items}
        total={total}
        page={page}
        pageSize={pageSize}
        actors={actors}
        filters={{ action, entityType, actorId, dateFrom, dateTo }}
      />
    </div>
  );
}
