import { adminPath } from "@/lib/surface";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireAdmin } from "@/features/admin/guard";
import { listAdminServiceTickets } from "@/features/admin/queries-9c";
import { formatOrderDateTime } from "@/features/orders/utils";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const STATUS_LABELS: Record<string, string> = {
  open: "Terbuka",
  diagnosing: "Diagnosis",
  waiting_parts: "Menunggu Suku Cadang",
  repairing: "Perbaikan",
  done: "Selesai",
  closed: "Ditutup",
  cancelled: "Dibatalkan",
};

export default async function AdminServiceListPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = typeof sp.status === "string" ? sp.status : "all";
  const ticketType = typeof sp.type === "string" ? sp.type : "all";
  const page = typeof sp.page === "string" ? Math.max(1, Number(sp.page) || 1) : 1;

  const { rows, total, pageSize } = await listAdminServiceTickets({
    q,
    status,
    ticketType,
    page,
  });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tiket Servis & Klaim Garansi"
        description="Kelola diagnosis, estimasi biaya, balasan pelanggan, dan tanda terima perangkat."
        breadcrumbs={[{ label: "Dashboard", href: adminPath("/") }, { label: "Tiket Servis" }]}
      />

      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "all", label: "Semua" },
          { key: "action_needed", label: "Perlu Tindakan" },
          { key: "open", label: "Terbuka" },
          { key: "diagnosing", label: "Diagnosis" },
          { key: "waiting_parts", label: "Menunggu Suku Cadang" },
          { key: "repairing", label: "Perbaikan" },
          { key: "done", label: "Selesai" },
          { key: "closed", label: "Ditutup" },
        ].map((tab) => (
          <Button
            key={tab.key}
            asChild
            size="sm"
            variant={status === tab.key ? "primary" : "outline"}
          >
            <Link href={adminPath(`/servis?status=${tab.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`)}>
              {tab.label}
            </Link>
          </Button>
        ))}
      </div>

      <form className="flex flex-wrap items-center gap-2" method="get">
        <input type="hidden" name="status" value={status} />
        <Input
          name="q"
          defaultValue={q}
          placeholder="Cari nomor tiket, nama kontak, merek, atau serial..."
          className="max-w-sm"
        />
        <select
          name="type"
          defaultValue={ticketType}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">Semua Tipe</option>
          <option value="service">Servis Reguler</option>
          <option value="warranty_claim">Klaim Garansi</option>
        </select>
        <Button type="submit" size="sm">
          Filter
        </Button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Nomor Tiket</th>
              <th className="px-4 py-3">Tipe</th>
              <th className="px-4 py-3">Perangkat</th>
              <th className="px-4 py-3">Kontak</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Estimasi</th>
              <th className="px-4 py-3">Dibuat</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                  Tidak ada tiket servis yang cocok dengan filter.
                </td>
              </tr>
            ) : (
              rows.map((tk) => (
                <tr key={tk.id} className="hover:bg-muted/20">
                  <td className="px-4 py-3 font-mono text-xs font-semibold">
                    {tk.ticket_number}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={tk.ticket_type === "warranty_claim" ? "warning" : "secondary"}>
                      {tk.ticket_type === "warranty_claim" ? "Klaim Garansi" : "Servis"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">
                      {tk.brand} {tk.model ?? tk.device_type}
                    </p>
                    {tk.serial_number && (
                      <p className="font-mono text-xs text-muted-foreground">
                        SN: {tk.serial_number}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p>{tk.contact_name ?? "-"}</p>
                    <p className="text-xs text-muted-foreground">{tk.contact_phone ?? "-"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline">{STATUS_LABELS[tk.status] ?? tk.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {tk.estimate_status === "none" ? (
                      <span className="text-muted-foreground">-</span>
                    ) : (
                      <Badge
                        variant={
                          tk.estimate_status === "approved"
                            ? "success"
                            : tk.estimate_status === "declined"
                              ? "destructive"
                              : "warning"
                        }
                      >
                        {tk.estimate_status}
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {formatOrderDateTime(tk.created_at)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button asChild size="sm" variant="outline">
                      <Link href={adminPath(`/servis/${tk.id}`)}>Kelola</Link>
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Halaman {page} dari {totalPages} ({total} tiket)
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Button asChild size="sm" variant="outline">
                <Link href={adminPath(`/servis?status=${status}&page=${page - 1}`)}>Sebelumnya</Link>
              </Button>
            )}
            {page < totalPages && (
              <Button asChild size="sm" variant="outline">
                <Link href={adminPath(`/servis?status=${status}&page=${page + 1}`)}>Berikutnya</Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
