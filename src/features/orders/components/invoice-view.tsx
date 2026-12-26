"use client";

import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { formatRupiah } from "@/features/catalog/utils";
import { SITE_CONFIG } from "@/lib/site-config";
import type { OrderDetailData } from "../types";
import { formatOrderDate } from "../utils";

export type InvoiceSellerInfo = {
  legalName: string;
  npwp: string | null;
  address: string;
  email: string;
  phone: string;
};

export function InvoiceView({
  order,
  seller,
}: {
  order: OrderDetailData;
  seller?: InvoiceSellerInfo;
}) {
  const t = useTranslations("orders");
  const sellerInfo: InvoiceSellerInfo = seller ?? SITE_CONFIG.invoiceSeller;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/akun/pesanan/${order.id}`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Detail Pesanan</span>
          </Link>
        </Button>
        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={() => window.print()}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>{t("printInvoiceBtn")}</span>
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
            <p className="text-sm font-semibold">{sellerInfo.legalName}</p>
            <p className="text-xs text-slate-600">{sellerInfo.address}</p>
            <p className="text-xs text-slate-600">
              {sellerInfo.email} · {sellerInfo.phone}
            </p>
            {sellerInfo.npwp ? (
              <p className="text-xs text-slate-600">NPWP: {sellerInfo.npwp}</p>
            ) : null}
          </div>

          <div className="sm:text-right">
            <h1 className="text-2xl font-bold tracking-tight">
              Invoice / Bukti Pesanan
            </h1>
            <p className="text-sm font-semibold text-blue-600">
              {order.orderNumber}
            </p>
            <p className="text-xs text-slate-600">
              Tanggal: {formatOrderDate(order.createdAt)}
            </p>
          </div>
        </header>

        <Separator className="my-6" />

        {order.addressSnapshot ? (
          <div className="mb-6 text-sm">
            <p className="text-xs font-semibold text-slate-500 uppercase">
              Ditagihkan & Dikirim Kepada
            </p>
            <p className="mt-1 font-semibold">
              {order.addressSnapshot.recipient}
            </p>
            <p className="text-slate-600">{order.addressSnapshot.phone}</p>
            <p className="text-xs text-slate-600">
              {order.addressSnapshot.street}, {order.addressSnapshot.district},{" "}
              {order.addressSnapshot.city}, {order.addressSnapshot.province}{" "}
              {order.addressSnapshot.postal_code}
            </p>
          </div>
        ) : null}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                <th className="py-2.5 pr-4">Produk</th>
                <th className="py-2.5 px-2 text-right">Qty</th>
                <th className="py-2.5 px-2 text-right">Harga Satuan</th>
                <th className="py-2.5 pl-2 text-right">Jumlah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 pr-4 font-medium">{item.nameSnapshot}</td>
                  <td className="py-3 px-2 text-right tabular-nums">
                    {item.qty}
                  </td>
                  <td className="py-3 px-2 text-right tabular-nums">
                    {formatRupiah(item.priceSnapshot)}
                  </td>
                  <td className="py-3 pl-2 text-right font-semibold tabular-nums">
                    {formatRupiah(item.priceSnapshot * item.qty)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex justify-end">
          <div className="w-full max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal</span>
              <span className="tabular-nums">
                {formatRupiah(order.subtotal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Ongkos Kirim</span>
              <span className="tabular-nums">
                {formatRupiah(order.shippingFee)}
              </span>
            </div>
            {order.paymentCode ? (
              <div className="flex justify-between">
                <span className="text-slate-600">Kode Unik Transfer</span>
                <span className="tabular-nums">Rp {order.paymentCode}</span>
              </div>
            ) : null}
            <Separator className="my-2" />
            <div className="flex justify-between text-base font-bold">
              <span>Total</span>
              <span className="tabular-nums text-blue-600">
                {formatRupiah(order.total)}
              </span>
            </div>
          </div>
        </div>

        <footer className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-500 space-y-1">
          {SITE_CONFIG.pricesIncludeTax !== null ? (
            <p>
              {SITE_CONFIG.pricesIncludeTax
                ? "Harga sudah termasuk PPN."
                : "Harga belum termasuk PPN."}
            </p>
          ) : null}
          <p>{SITE_CONFIG.returnPolicySummary}</p>
        </footer>
      </article>
    </div>
  );
}
