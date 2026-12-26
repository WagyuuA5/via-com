"use client";

import { useAdminPath } from "@/components/admin/admin-surface-context";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Search } from "lucide-react";
import { ToastBanner } from "@/components/admin/status-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { adminExportRfqCsvAction } from "@/features/admin/actions-9b";
import type { AdminRfqListItem, RfqStatusValue } from "@/features/admin/types";
import { formatRupiah } from "@/features/catalog/utils";
import { formatOrderDate } from "@/features/orders/utils";

const STATUS_BADGE: Record<
  RfqStatusValue,
  { label: string; variant: "default" | "secondary" | "success" | "warning" | "destructive" | "outline" }
> = {
  draft: { label: "Draf", variant: "outline" },
  submitted: { label: "Menunggu Penawaran", variant: "warning" },
  quoted: { label: "Penawaran Dikirim", variant: "default" },
  negotiating: { label: "Negosiasi", variant: "warning" },
  accepted: { label: "Disetujui", variant: "success" },
  rejected: { label: "Ditolak", variant: "destructive" },
  cancelled: { label: "Dibatalkan", variant: "outline" },
  expired: { label: "Kedaluwarsa", variant: "outline" },
};

type Props = {
  items: AdminRfqListItem[];
  total: number;
  page: number;
  pageSize: number;
  statusCounts: Record<string, number>;
  filters: {
    search: string;
    status: string;
    tab: string;
    dateFrom: string;
    dateTo: string;
  };
};

export function RfqListClient({
  items,
  total,
  page,
  pageSize,
  statusCounts,
  filters,
}: Props) {
  const toAdmin = useAdminPath();
  const router = useRouter();
  const [search, setSearch] = useState(filters.search);
  const [status, setStatus] = useState(filters.status);
  const [dateFrom, setDateFrom] = useState(filters.dateFrom);
  const [dateTo, setDateTo] = useState(filters.dateTo);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [isExporting, startExport] = useTransition();

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const needsQuoteCount =
    (statusCounts.submitted ?? 0) + (statusCounts.negotiating ?? 0);

  function pushUrl(next: Partial<typeof filters> & { page?: number }) {
    const qs = new URLSearchParams();
    const s = next.search ?? search;
    const st = next.status ?? status;
    const tb = next.tab ?? filters.tab;
    const df = next.dateFrom ?? dateFrom;
    const dt = next.dateTo ?? dateTo;
    const pg = next.page ?? 1;
    if (s.trim()) qs.set("search", s.trim());
    if (tb && tb !== "all") qs.set("tab", tb);
    else if (st && st !== "all") qs.set("status", st);
    if (df) qs.set("dateFrom", df);
    if (dt) qs.set("dateTo", dt);
    if (pg > 1) qs.set("page", String(pg));
    router.push(toAdmin(`/rfq${qs.toString() ? `?${qs.toString()}` : ""}`));
  }

  function handleExportCsv() {
    setFeedback(null);
    startExport(async () => {
      const res = await adminExportRfqCsvAction(filters);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      const blob = new Blob([res.data.csv], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.data.filename;
      a.click();
      URL.revokeObjectURL(url);
      setFeedback({ ok: true, text: `Berhasil mengunduh ${res.data.filename}` });
    });
  }

  return (
    <div className="space-y-4">
      <ToastBanner ok={feedback?.ok ?? false} message={feedback?.text ?? null} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={filters.tab !== "needs_quote" ? "primary" : "outline"}
            size="sm"
            onClick={() => pushUrl({ tab: "all", status: "all", page: 1 })}
          >
            Semua RFQ ({Object.values(statusCounts).reduce((a, b) => a + b, 0)})
          </Button>
          <Button
            type="button"
            variant={filters.tab === "needs_quote" ? "primary" : "outline"}
            size="sm"
            onClick={() => pushUrl({ tab: "needs_quote", status: "all", page: 1 })}
          >
            Perlu Penawaran ({needsQuoteCount})
          </Button>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          isLoading={isExporting}
          onClick={handleExportCsv}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Ekspor CSV</span>
        </Button>
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cari nomor RFQ, perusahaan, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && pushUrl({ page: 1 })}
              className="pl-9"
            />
          </div>
          <select
            aria-label="Filter status RFQ"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              pushUrl({ tab: "all", status: e.target.value, page: 1 });
            }}
            className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="all">Semua Status</option>
            <option value="submitted">Menunggu Penawaran</option>
            <option value="quoted">Penawaran Dikirim</option>
            <option value="negotiating">Negosiasi</option>
            <option value="accepted">Disetujui</option>
            <option value="rejected">Ditolak</option>
            <option value="cancelled">Dibatalkan</option>
            <option value="expired">Kedaluwarsa</option>
          </select>
          <Input
            type="date"
            aria-label="Dari tanggal"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <div className="flex gap-2">
            <Input
              type="date"
              aria-label="Sampai tanggal"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => pushUrl({ page: 1 })}
            >
              Cari
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Nomor RFQ</th>
              <th className="px-4 py-3">Perusahaan & Kontak</th>
              <th className="px-4 py-3">Durasi / Item</th>
              <th className="px-4 py-3">Total Penawaran</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
                  Tidak ada RFQ yang cocok dengan filter.
                </td>
              </tr>
            ) : (
              items.map((r) => {
                const badge = STATUS_BADGE[r.status] ?? {
                  label: r.status,
                  variant: "outline" as const,
                };
                return (
                  <tr key={r.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-semibold">
                        {r.rfqNumber}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatOrderDate(r.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">
                        {r.companyName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {r.contactName} · {r.contactEmail}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p>{r.durationDays} hari</p>
                      <p className="text-muted-foreground">
                        {r.itemCount} jenis unit · {r.city}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-medium tabular-nums">
                      {r.quotedTotal !== null ? (
                        <div>
                          <p>{formatRupiah(r.quotedTotal)}</p>
                          <p className="text-[11px] text-muted-foreground">
                            v{r.quoteVersion}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Belum dikutip
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={toAdmin(`/rfq/${r.id}`)}>Kelola</Link>
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Total {total} RFQ (halaman {page} dari {totalPages})
        </span>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => pushUrl({ page: page - 1 })}
          >
            Sebelumnya
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => pushUrl({ page: page + 1 })}
          >
            Berikutnya
          </Button>
        </div>
      </div>
    </div>
  );
}
