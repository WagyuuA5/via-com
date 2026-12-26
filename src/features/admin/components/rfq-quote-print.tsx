"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type {
  AdminRfqQuoteSnapshot,
} from "@/features/admin/types";
import { formatRupiah } from "@/features/catalog/utils";
import { formatOrderDate } from "@/features/orders/utils";

export type QuotePrintSeller = {
  legalName: string;
  npwp: string | null;
  address: string;
  email: string;
  phone: string;
};

export type QuotePrintData = {
  rfqNumber: string;
  companyName: string;
  companyNpwp: string | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  deliveryAddress: string;
  city: string;
  startDate: string | null;
  durationDays: number;
  status: string;
  quoteVersion: number;
  quoteValidUntil: string | null;
  quotedTotal: number | null;
  snapshot: AdminRfqQuoteSnapshot | null;
  fallbackItems: {
    productName: string;
    quantity: number;
    unitPriceQuoted: number;
    lineTotal: number;
  }[];
  createdAt: string;
};

export function RfqQuotePrintView({
  quote,
  seller,
  backHref,
  backLabel,
  pricesIncludeTax,
}: {
  quote: QuotePrintData;
  seller: QuotePrintSeller;
  backHref: string;
  backLabel: string;
  pricesIncludeTax: boolean | null;
}) {
  const items =
    quote.snapshot?.items.map((it) => ({
      productName: it.product_name,
      quantity: it.quantity,
      unitPriceQuoted: it.unit_price_quoted,
      lineTotal: it.line_total,
    })) ?? quote.fallbackItems;

  const adjustments = quote.snapshot?.adjustments ?? [];
  const itemsSubtotal =
    quote.snapshot?.items_subtotal ??
    items.reduce((s, i) => s + i.lineTotal, 0);
  const grandTotal = quote.snapshot?.quoted_total ?? quote.quotedTotal ?? itemsSubtotal;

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
          <span>Cetak / Simpan PDF</span>
        </Button>
      </div>

      <article className="mx-auto max-w-3xl rounded-2xl border border-border bg-white p-6 text-slate-900 shadow-xs sm:p-10 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo-wordmark.png"
              alt="Via Computama"
              width={180}
              height={27}
              className="mb-1.5 h-7 w-auto object-contain"
            />
            <p className="text-sm font-semibold">{seller.legalName}</p>
            <p className="text-xs text-slate-600">{seller.address}</p>
            <p className="text-xs text-slate-600">
              {seller.email} · {seller.phone}
            </p>
            {seller.npwp ? (
              <p className="text-xs text-slate-600">NPWP: {seller.npwp}</p>
            ) : null}
          </div>

          <div className="sm:text-right">
            <h1 className="text-xl font-bold tracking-tight">
              PENAWARAN HARGA SEWA (QUOTATION)
            </h1>
            <p className="font-mono text-sm font-semibold text-blue-700">
              {quote.rfqNumber} · Versi {Math.max(1, quote.quoteVersion)}
            </p>
            <p className="text-xs text-slate-600">
              Tanggal: {formatOrderDate(quote.createdAt)}
            </p>
            {quote.quoteValidUntil ? (
              <p className="text-xs font-medium text-amber-800">
                Berlaku s.d.: {quote.quoteValidUntil}
              </p>
            ) : null}
          </div>
        </header>

        <Separator className="my-6 bg-slate-200" />

        <section className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
          <div className="space-y-1">
            <p className="font-semibold uppercase text-slate-500">
              Ditujukan Kepada
            </p>
            <p className="text-sm font-semibold text-slate-900">
              {quote.companyName}
            </p>
            <p>
              UP: {quote.contactName} ({quote.contactPhone})
            </p>
            <p>{quote.contactEmail}</p>
            {quote.companyNpwp ? <p>NPWP: {quote.companyNpwp}</p> : null}
          </div>
          <div className="space-y-1">
            <p className="font-semibold uppercase text-slate-500">
              Rincian Pengiriman & Durasi
            </p>
            <p>{quote.deliveryAddress}</p>
            <p>{quote.city}</p>
            <p>
              Durasi Sewa: <strong>{quote.durationDays} hari</strong>
              {quote.startDate ? ` (mulai ${quote.startDate})` : ""}
            </p>
          </div>
        </section>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-300 text-slate-600">
                <th className="py-2 pr-3">Perangkat</th>
                <th className="py-2 px-2 text-right">Qty</th>
                <th className="py-2 px-2 text-right">Durasi</th>
                <th className="py-2 px-2 text-right">Harga / Unit / Hari</th>
                <th className="py-2 pl-2 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.map((it, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 pr-3 font-medium">{it.productName}</td>
                  <td className="py-2.5 px-2 text-right tabular-nums">
                    {it.quantity}
                  </td>
                  <td className="py-2.5 px-2 text-right tabular-nums">
                    {quote.durationDays} hari
                  </td>
                  <td className="py-2.5 px-2 text-right tabular-nums">
                    {formatRupiah(it.unitPriceQuoted)}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-medium tabular-nums">
                    {formatRupiah(it.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 ml-auto max-w-xs space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-600">Subtotal Item</span>
            <span className="font-medium tabular-nums">
              {formatRupiah(itemsSubtotal)}
            </span>
          </div>
          {adjustments.map((adj, idx) => (
            <div key={idx} className="flex justify-between">
              <span className="text-slate-600">{adj.reason}</span>
              <span className="font-medium tabular-nums">
                {adj.amount < 0 ? "-" : "+"}
                {formatRupiah(Math.abs(adj.amount))}
              </span>
            </div>
          ))}
          <Separator className="my-2 bg-slate-300" />
          <div className="flex justify-between text-sm font-bold text-slate-900">
            <span>Total Penawaran</span>
            <span className="tabular-nums">{formatRupiah(grandTotal)}</span>
          </div>
          {pricesIncludeTax !== null ? (
            <p className="text-[11px] text-slate-500 text-right">
              {pricesIncludeTax
                ? "Harga sudah termasuk PPN."
                : "Harga belum termasuk PPN."}
            </p>
          ) : null}
        </div>

        <Separator className="my-6 bg-slate-200" />

        {/* PLACEHOLDER TEKS LEGAL: tinjau bersama tim legal sebelum launch */}
        <footer className="space-y-1.5 text-[11px] leading-relaxed text-slate-600">
          <p className="font-semibold text-slate-800">Catatan & Ketentuan:</p>
          <p>
            Dokumen penawaran ini bukan kontrak mengikat sampai disetujui secara
            tertulis oleh kedua belah pihak melalui Purchase Order (PO) atau
            perjanjian sewa resmi.
          </p>
          <p>
            Satuan harga penawaran di atas adalah IDR per unit per hari dengan
            pembulatan ke rupiah terdekat. Ketersediaan unit dikonfirmasi ulang
            saat persetujuan.
          </p>
        </footer>
      </article>
    </div>
  );
}
