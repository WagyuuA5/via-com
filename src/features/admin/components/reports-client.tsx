"use client";

import { useState, useTransition } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminExportReportCsvAction } from "../actions-9c";

interface Props {
  from: string;
  to: string;
  overview: Record<string, number | string>;
  revenueSeries: Array<{ bucket_date: string; value: number }>;
  topProducts: Array<{
    product_id: string | null;
    name: string;
    units_sold: number;
    revenue: number;
  }>;
  serviceReport: {
    by_status?: Record<string, number>;
    by_category?: Record<string, number>;
    avg_resolution_hours?: number;
    median_resolution_hours?: number;
  };
}

function formatIdr(n: number) {
  return `Rp ${Math.round(n).toLocaleString("id-ID")}`;
}

export function ReportsClient({
  from,
  to,
  overview,
  revenueSeries,
  topProducts,
  serviceReport,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const maxRev = Math.max(1, ...revenueSeries.map((d) => d.value));

  function handleExportCsv() {
    setErr(null);
    startTransition(async () => {
      const res = await adminExportReportCsvAction({ from, to });
      if (!res.ok) {
        setErr(res.error);
        return;
      }
      const blob = new Blob([res.data.csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.data.filename;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  return (
    <div className="space-y-6">
      {err && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {err}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Pendapatan (Paid, Non-Batal)</p>
            <p className="mt-1 text-xl font-bold tabular-nums">
              {formatIdr(Number(overview.revenue ?? 0))}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {Number(overview.paid_orders ?? 0)} pesanan · Rata-rata{" "}
              {formatIdr(Number(overview.avg_order_value ?? 0))}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">RFQ Masuk & Konversi</p>
            <p className="mt-1 text-xl font-bold tabular-nums">
              {Number(overview.rfq_submitted ?? 0)} ({Number(overview.rfq_conversion_pct ?? 0)}%)
            </p>
            <p className="text-[11px] text-muted-foreground">
              Disetujui: {Number(overview.rfq_accepted ?? 0)} RFQ
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Nilai Penawaran RFQ</p>
            <p className="mt-1 text-xl font-bold tabular-nums">
              {formatIdr(Number(overview.rfq_quoted_value ?? 0))}
            </p>
            <p className="text-[11px] text-muted-foreground">Total quoted_total periode ini</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Tiket Servis & Klaim Garansi</p>
            <p className="mt-1 text-xl font-bold tabular-nums">
              {Number(overview.service_tickets ?? 0)} ({Number(overview.warranty_claims ?? 0)} klaim)
            </p>
            <p className="text-[11px] text-muted-foreground">
              Rata-rata selesai: {serviceReport.avg_resolution_hours ?? 0} jam (median{" "}
              {serviceReport.median_resolution_hours ?? 0} jam)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Grafik SVG Ringan (tanpa pustaka eksternal) */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Tren Pendapatan ({from} s.d. {to})</CardTitle>
          <Button size="sm" variant="outline" disabled={isPending} onClick={handleExportCsv}>
            <Download className="mr-1.5 h-4 w-4" />
            Ekspor CSV Produk
          </Button>
        </CardHeader>
        <CardContent>
          {revenueSeries.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Belum ada transaksi paid pada rentang tanggal ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${Math.max(480, revenueSeries.length * 48)} 180`}
                className="h-48 w-full min-w-[480px]"
                role="img"
                aria-label="Grafik tren pendapatan"
              >
                {revenueSeries.map((pt, i) => {
                  const barH = Math.max(4, Math.round((pt.value / maxRev) * 130));
                  const x = i * 48 + 12;
                  const y = 145 - barH;
                  return (
                    <g key={pt.bucket_date}>
                      <rect
                        x={x}
                        y={y}
                        width={28}
                        height={barH}
                        rx={4}
                        className="fill-primary/80"
                      >
                        <title>
                          {pt.bucket_date}: {formatIdr(pt.value)}
                        </title>
                      </rect>
                      <text
                        x={x + 14}
                        y={165}
                        textAnchor="middle"
                        className="fill-muted-foreground text-[9px]"
                      >
                        {pt.bucket_date.slice(5)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Top Produk Terjual</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-border text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2 pr-4">Produk</th>
                <th className="py-2 pr-4 text-right">Unit Terjual</th>
                <th className="py-2 text-right">Pendapatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {topProducts.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-6 text-center text-muted-foreground">
                    Belum ada penjualan produk pada periode ini.
                  </td>
                </tr>
              ) : (
                topProducts.map((p, i) => (
                  <tr key={p.product_id ?? i}>
                    <td className="py-2.5 pr-4 font-medium">{p.name}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">{p.units_sold}</td>
                    <td className="py-2.5 text-right tabular-nums">{formatIdr(p.revenue)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Definisi metrik (zona waktu Asia/Jakarta, maks 366 hari): Pendapatan = jumlah total pesanan
        dengan payment_status = &apos;paid&apos; dan status ≠ &apos;cancelled&apos;; Konversi RFQ =
        accepted / submitted; Waktu penyelesaian servis = selisih created_at sampai status
        &apos;done&apos;. Rincian lengkap di <code>docs/REPORTS.md</code>.
      </p>
    </div>
  );
}
