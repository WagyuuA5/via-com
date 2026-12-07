import { adminPath } from "@/lib/surface";
import { PageHeader } from "@/components/admin/page-header";
import { RfqListClient } from "@/features/admin/components/rfq-list-client";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminRfqList } from "@/features/admin/queries-9b";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminRfqListPage({ searchParams }: PageProps) {
  await requireAdmin();
  const sp = await searchParams;
  const pick = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
  };

  const search = pick("search");
  const status = pick("status") || "all";
  const tab = pick("tab") || "all";
  const dateFrom = pick("dateFrom");
  const dateTo = pick("dateTo");
  const page = Math.max(1, Number(pick("page")) || 1);
  const pageSize = 20;

  const { items, total, statusCounts } = await getAdminRfqList({
    search,
    status,
    tab,
    dateFrom,
    dateTo,
    page,
    pageSize,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manajemen RFQ Sewa Korporat"
        description="Tinjau permintaan penawaran sewa B2B, buat penawaran resmi berversi, dan kelola status negosiasi."
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "RFQ Sewa" },
        ]}
      />
      <RfqListClient
        items={items}
        total={total}
        page={page}
        pageSize={pageSize}
        statusCounts={statusCounts}
        filters={{ search, status, tab, dateFrom, dateTo }}
      />
    </div>
  );
}
