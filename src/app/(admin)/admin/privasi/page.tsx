import { adminPath } from "@/lib/surface";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/features/admin/guard";
import { listAdminPrivacyRequests } from "@/features/admin/queries-9c";
import { PrivacyClient } from "@/features/admin/components/privacy-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminPrivacyPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "all";

  const { rows } = await listAdminPrivacyRequests({ status });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Permintaan Privasi (UU PDP)"
        description="Tangani permintaan ekspor data pribadi dan anonimisasi akun (wajib dry-run & konfirmasi frasa)."
        breadcrumbs={[{ label: "Dashboard", href: adminPath("/") }, { label: "Privasi" }]}
      />

      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "all", label: "Semua" },
          { key: "open", label: "Terbuka" },
          { key: "in_review", label: "Ditinjau" },
          { key: "done", label: "Selesai" },
          { key: "rejected", label: "Ditolak" },
        ].map((tab) => (
          <Button
            key={tab.key}
            asChild
            size="sm"
            variant={status === tab.key ? "primary" : "outline"}
          >
            <Link href={adminPath(`/privasi?status=${tab.key}`)}>{tab.label}</Link>
          </Button>
        ))}
      </div>

      <PrivacyClient rows={rows as never[]} />
    </div>
  );
}
