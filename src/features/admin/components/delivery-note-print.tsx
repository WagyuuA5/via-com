"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { AdminOrderDetail } from "@/features/admin/types";

/**
 * Surat Jalan / Daftar Pengiriman (Print CSS) — SENGAJA TANPA DATA PEMBAYARAN / HARGA.
 */
export function DeliveryNotePrintView({
  orders,
  title,
  subtitle,
  backHref,
  backLabel,
  companyLegalName,
}: {
  orders: AdminOrderDetail[];
  title: string;
  subtitle?: string;
  backHref: string;
  backLabel: string;
  companyLegalName: string;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button variant="ghost" size="sm" asChild>
          <Link href={backHref}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{backLabel}</span>
          </Link>
        </Button>
        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={() => window.print()}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>Cetak Surat Jalan</span>
        </Button>
      </div>

      <div className="mx-auto max-w-3xl space-y-6">
        {orders.length === 0 ? (
          <div className="rounded-2xl border border-border bg-white p-8 text-center text-sm text-slate-600">
            Tidak ada pesanan untuk dicetak pada kriteria ini.
          </div>
        ) : (
          orders.map((order, idx) => (
            <article
              key={order.id}
              className={`rounded-2xl border border-border bg-white p-6 text-slate-900 shadow-xs sm:p-8 print:border print:border-slate-300 print:shadow-none ${
                idx > 0 ? "print:break-before-page" : ""
              }`}
            >
              <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/logo-wordmark.png"
                    alt="Via Computama"
                    width={170}
                    height={25}
                    className="mb-1 h-6 w-auto object-contain"
                  />
                  <p className="text-xs font-semibold">{companyLegalName}</p>
                </div>
                <div className="sm:text-right">
                  <h1 className="text-lg font-bold tracking-tight">{title}</h1>
                  {subtitle ? (
                    <p className="text-xs text-slate-500">{subtitle}</p>
                  ) : null}
                  <p className="font-mono text-sm font-semibold">
                    {order.orderNumber}
                  </p>
                </div>
              </header>

              <Separator className="my-4 bg-slate-200" />

              <section className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="font-semibold uppercase text-slate-500">
                    Penerima
                  </p>
                  <p className="text-sm font-semibold">
                    {order.addressSnapshot?.recipient ?? order.customerName}
                  </p>
                  <p>Telp: {order.addressSnapshot?.phone ?? "-"}</p>
                  <p>{order.addressSnapshot?.street ?? "-"}</p>
                  <p>
                    {[
                      order.addressSnapshot?.district,
                      order.addressSnapshot?.city,
                      order.addressSnapshot?.province,
                      order.addressSnapshot?.postal_code,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="font-semibold uppercase text-slate-500">
                    Jadwal & Kurir
                  </p>
                  <p>
                    Tanggal Kirim:{" "}
                    <strong>
                      {order.confirmedDeliveryDate ??
                        order.preferredDeliveryDate ??
                        "Belum dijadwalkan"}
                    </strong>
                  </p>
                  <p>
                    Jendela Waktu:{" "}
                    <strong>
                      {order.confirmedDeliveryWindow ??
                        order.preferredDeliveryWindow ??
                        "-"}
                    </strong>
                  </p>
                  {order.courierName ? (
                    <p>
                      Kurir: {order.courierName}
                      {order.trackingNumber ? ` (${order.trackingNumber})` : ""}
                    </p>
                  ) : null}
                  {order.customerNote ? (
                    <p className="mt-1 rounded bg-slate-100 p-2">
                      Catatan: {order.customerNote}
                    </p>
                  ) : null}
                </div>
              </section>

              <div className="mt-5">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-300 text-slate-600">
                      <th className="py-2 pr-3">No</th>
                      <th className="py-2 px-2">Nama Perangkat</th>
                      <th className="py-2 pl-2 text-right">Jumlah Unit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {order.items.map((it, i) => (
                      <tr key={it.id}>
                        <td className="py-2 pr-3">{i + 1}</td>
                        <td className="py-2 px-2 font-medium">
                          {it.nameSnapshot}
                        </td>
                        <td className="py-2 pl-2 text-right font-semibold tabular-nums">
                          {it.qty} unit
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-8 grid grid-cols-2 gap-8 pt-4 text-center text-xs text-slate-600">
                <div>
                  <p className="mb-12">Diserahkan Oleh (Kurir / Via Computama)</p>
                  <div className="border-t border-slate-400 pt-1">
                    Nama & Tanda Tangan
                  </div>
                </div>
                <div>
                  <p className="mb-12">Diterima Dengan Baik Oleh</p>
                  <div className="border-t border-slate-400 pt-1">
                    Nama, Tanda Tangan & Tanggal
                  </div>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
