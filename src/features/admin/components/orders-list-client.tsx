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
import { adminExportOrdersCsvAction } from "@/features/admin/actions-9b";
import type { AdminOrderListItem } from "@/features/admin/types";
import { formatRupiah } from "@/features/catalog/utils";
import { formatOrderDate } from "@/features/orders/utils";

type Props = {
  items: AdminOrderListItem[];
  total: number;
  page: number;
  pageSize: number;
  tabCounts: { all: number; verify: number; readyToShip: number };
  filters: {
    search: string;
    status: string;
    paymentStatus: string;
    tab: string;
    dateFrom: string;
    dateTo: string;
  };
};

export function OrdersListClient({
  items,
  total,
  page,
  pageSize,
  tabCounts,
  filters,
}: Props) {
  const toAdmin = useAdminPath();
  const router = useRouter();
  const [search, setSearch] = useState(filters.search);
  const [status, setStatus] = useState(filters.status);
  const [paymentStatus, setPaymentStatus] = useState(filters.paymentStatus);
  const [dateFrom, setDateFrom] = useState(filters.dateFrom);
  const [dateTo, setDateTo] = useState(filters.dateTo);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [isExporting, startExport] = useTransition();

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  function pushUrl(next: Partial<typeof filters> & { page?: number }) {
    const qs = new URLSearchParams();
    const s = next.search ?? search;
    const st = next.status ?? status;
    const ps = next.paymentStatus ?? paymentStatus;
    const tb = next.tab ?? filters.tab;
    const df = next.dateFrom ?? dateFrom;
    const dt = next.dateTo ?? dateTo;
    const pg = next.page ?? 1;
    if (s.trim()) qs.set("search", s.trim());
    if (tb && tb !== "all") {
      qs.set("tab", tb);
    } else {
      if (st && st !== "all") qs.set("status", st);
      if (ps && ps !== "all") qs.set("paymentStatus", ps);
    }
    if (df) qs.set("dateFrom", df);
    if (dt) qs.set("dateTo", dt);
    if (pg > 1) qs.set("page", String(pg));
    router.push(toAdmin(`/pesanan${qs.toString() ? `?${qs.toString()}` : ""}`));
  }

  function handleExportCsv() {
    setFeedback(null);
    startExport(async () => {
      const res = await adminExportOrdersCsvAction(filters);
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
            variant={
              filters.tab !== "verify" && filters.tab !== "ready_to_ship"
                ? "primary"
                : "outline"
            }
            size="sm"
            onClick={() =>
              pushUrl({ tab: "all", status: "all", paymentStatus: "all", page: 1 })
            }
          >
            Semua ({tabCounts.all})
          </Button>
          <Button
            type="button"
            variant={filters.tab === "verify" ? "primary" : "outline"}
            size="sm"
            onClick={() => pushUrl({ tab: "verify", page: 1 })}
          >
            Perlu Verifikasi Bayar ({tabCounts.verify})
          </Button>
          <Button
            type="button"
            variant={filters.tab === "ready_to_ship" ? "primary" : "outline"}
            size="sm"
            onClick={() => pushUrl({ tab: "ready_to_ship", page: 1 })}
          >
            Siap Dikirim ({tabCounts.readyToShip})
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
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cari nomor pesanan (VCOM-...)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && pushUrl({ page: 1 })}
              className="pl-9"
            />
          </div>
          <select
            aria-label="Filter status pesanan"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              pushUrl({ tab: "all", status: e.target.value, page: 1 });
            }}
            className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="all">Semua Status</option>
            <option value="pending">Pending</option>
            <option value="processing">Diproses</option>
            <option value="shipped">Dikirim</option>
            <option value="delivered">Selesai</option>
            <option value="cancelled">Dibatalkan</option>
          </select>
          <select
            aria-label="Filter status pembayaran"
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value);
              pushUrl({ tab: "all", paymentStatus: e.target.value, page: 1 });
            }}
            className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="all">Semua Pembayaran</option>
            <option value="unpaid">Belum Bayar</option>
            <option value="proof_submitted">Menunggu Verifikasi</option>
            <option value="paid">Lunas</option>
            <option value="failed">Ditolak / Gagal</option>
            <option value="refunded">Refunded</option>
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
        <table className="w-full min-w-[840px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Pesanan</th>
              <th className="px-4 py-3">Pelanggan</th>
              <th className="px-4 py-3">Total (Kode)</th>
              <th className="px-4 py-3">Pembayaran</th>
              <th className="px-4 py-3">Status & Jadwal</th>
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
                  Tidak ada pesanan yang cocok dengan filter.
                </td>
              </tr>
            ) : (
              items.map((o) => (
                <tr key={o.id} className="hover:bg-muted/20">
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs font-semibold">
                      {o.orderNumber}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatOrderDate(o.createdAt)} · {o.city}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">
                      {o.customerName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {o.customerEmail}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-medium tabular-nums">
                    <p>{formatRupiah(o.total)}</p>
                    {o.paymentCode ? (
                      <p className="text-[11px] text-muted-foreground">
                        Kode unik: {o.paymentCode}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        o.paymentStatus === "paid"
                          ? "success"
                          : o.paymentStatus === "proof_submitted"
                            ? "warning"
                            : o.paymentStatus === "failed"
                              ? "destructive"
                              : "outline"
                      }
                    >
                      {o.paymentStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <Badge variant="secondary">{o.status}</Badge>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {o.confirmedDeliveryDate
                        ? `Terkonfirmasi: ${o.confirmedDeliveryDate}`
                        : o.preferredDeliveryDate
                          ? `Pref: ${o.preferredDeliveryDate}`
                          : "Belum dijadwalkan"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={toAdmin(`/pesanan/${o.id}`)}>Kelola</Link>
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Total {total} pesanan (halaman {page} dari {totalPages})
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
