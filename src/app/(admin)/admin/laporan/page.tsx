import { adminPath } from "@/lib/surface";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminReportsData } from "@/features/admin/queries-9c";
import { ReportsClient } from "@/features/admin/components/reports-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toLocaleDateString("en-CA", {
    timeZone: "Asia/Jakarta",
  });
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const today = isoDaysAgo(0);
  const from = typeof sp.from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.from) ? sp.from : isoDaysAgo(30);
  const to = typeof sp.to === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.to) ? sp.to : today;
  const bucket =
    sp.bucket === "week" || sp.bucket === "month" ? sp.bucket : "day";

  const data = await getAdminReportsData({ from, to, bucket });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan & Analitik"
        description="Ringkasan pendapatan, konversi RFQ, top produk, dan performa servis (zona waktu Asia/Jakarta)."
        breadcrumbs={[{ label: "Dashboard", href: adminPath("/") }, { label: "Laporan" }]}
      />

      <div className="flex flex-wrap items-center gap-2">
        {[7, 30, 90].map((d) => (
          <Button key={d} asChild size="sm" variant="outline">
            <Link href={adminPath(`/laporan?from=${isoDaysAgo(d)}&to=${today}`)}>
              {d} Hari Terakhir
            </Link>
          </Button>
        ))}
      </div>

      <form className="flex flex-wrap items-center gap-2" method="get">
        <Input type="date" name="from" defaultValue={from} className="w-40" />
        <span className="text-xs text-muted-foreground">s.d.</span>
        <Input type="date" name="to" defaultValue={to} className="w-40" />
        <select
          name="bucket"
          defaultValue={bucket}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="day">Harian</option>
          <option value="week">Mingguan</option>
          <option value="month">Bulanan</option>
        </select>
        <Button type="submit" size="sm">
          Terapkan
        </Button>
      </form>

      <ReportsClient
        from={from}
        to={to}
        overview={data.overview}
        revenueSeries={data.revenueSeries}
        topProducts={data.topProducts}
        serviceReport={data.serviceReport}
      />
    </div>
  );
}
