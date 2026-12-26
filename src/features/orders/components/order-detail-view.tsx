import { Link } from "@/lib/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, Clock, CreditCard, Download, ExternalLink, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatRupiah } from "@/features/catalog/utils";
import { DeliveryPreferenceForm } from "@/features/delivery/components/delivery-preference-form";
import { buildGoogleMapsDirectionsUrl } from "@/lib/store-profile";
import type { OrderDetailData } from "../types";
import { formatOrderDateTime } from "../utils";
import { CancelOrderDialog } from "./cancel-order-dialog";
import { OrderStatusBadge, PaymentStatusBadge } from "./order-status-badges";

export async function OrderDetailView({ order }: { order: OrderDetailData }) {
  const t = await getTranslations("orders");

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button variant="ghost" size="sm" asChild className="-ml-3">
          <Link href="/akun/pesanan">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t("backToOrders")}</span>
          </Link>
        </Button>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="vcom-h2 font-bold text-foreground">
                {order.orderNumber}
              </h1>
              <OrderStatusBadge status={order.status} />
              <PaymentStatusBadge status={order.paymentStatus} />
            </div>
            <p className="text-xs text-muted-foreground">
              {formatOrderDateTime(order.createdAt)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {order.status === "pending" &&
            (order.paymentStatus === "unpaid" ||
              order.paymentStatus === "proof_submitted" ||
              order.paymentStatus === "failed") ? (
              <Button variant="primary" size="sm" asChild>
                <Link href={`/akun/pesanan/${order.id}/bayar`}>
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {order.paymentStatus === "failed"
                      ? "Unggah Ulang Bukti Bayar"
                      : t("payNowBtn")}
                  </span>
                </Link>
              </Button>
            ) : null}

            <Button variant="outline" size="sm" asChild>
              <Link href={`/akun/pesanan/${order.id}/invoice`}>
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>{t("invoiceBtn")}</span>
              </Link>
            </Button>

            <CancelOrderDialog
              orderId={order.id}
              status={order.status}
              paymentStatus={order.paymentStatus}
            />
          </div>
        </div>
      </div>

      {/* Banner Pembayaran Ditolak / Info Pengiriman Terkonfirmasi */}
      {order.status === "pending" && order.paymentStatus === "failed" ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <span>
            Pembayaran ditolak oleh tim verifikasi. Periksa catatan pada garis
            waktu lalu unggah ulang bukti transfer yang sesuai.
          </span>
          <Button
            variant="outline"
            className="border-destructive text-destructive hover:bg-destructive/10"
            size="sm"
            asChild
          >
            <Link href={`/akun/pesanan/${order.id}/bayar`}>
              Unggah Ulang Bukti
            </Link>
          </Button>
        </div>
      ) : null}

      {order.confirmedDeliveryDate || order.courierName ? (
        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
            {order.confirmedDeliveryDate ? (
              <div>
                <p className="text-xs font-medium text-emerald-800">
                  Jadwal Pengantaran Terkonfirmasi
                </p>
                <p className="font-semibold text-foreground">
                  {order.confirmedDeliveryDate}
                  {order.confirmedDeliveryWindow
                    ? ` · Slot ${order.confirmedDeliveryWindow}`
                    : ""}
                </p>
              </div>
            ) : null}
            {order.courierName ? (
              <div>
                <p className="text-xs font-medium text-emerald-800">
                  Kurir & Nomor Resi
                </p>
                <p className="font-semibold text-foreground">
                  {order.courierName}
                  {order.trackingNumber ? ` — ${order.trackingNumber}` : ""}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {/* Item & Biaya */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Daftar Produk</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border text-sm">
              {order.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div>
                    <p className="font-semibold text-foreground">
                      {item.nameSnapshot}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.qty} × {formatRupiah(item.priceSnapshot)}
                    </p>
                  </div>
                  <span className="font-bold tabular-nums text-foreground">
                    {formatRupiah(item.priceSnapshot * item.qty)}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Ringkasan Biaya</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="tabular-nums">
                  {formatRupiah(order.subtotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Ongkos Kirim</span>
                <span className="tabular-nums">
                  {formatRupiah(order.shippingFee)}
                </span>
              </div>
              {order.paymentCode ? (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Kode Unik</span>
                  <span className="tabular-nums">Rp {order.paymentCode}</span>
                </div>
              ) : null}
              <Separator />
              <div className="flex justify-between text-base font-bold">
                <span>Total</span>
                <span className="tabular-nums text-primary">
                  {formatRupiah(order.total)}
                </span>
              </div>
            </CardContent>
          </Card>

          {order.addressSnapshot ? (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Alamat Pengiriman</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p className="font-semibold text-foreground">
                  {order.addressSnapshot.recipient} (
                  {order.addressSnapshot.label})
                </p>
                <p className="text-muted-foreground">
                  {order.addressSnapshot.phone}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {order.addressSnapshot.street},{" "}
                  {order.addressSnapshot.district},{" "}
                  {order.addressSnapshot.city}, {order.addressSnapshot.province}{" "}
                  {order.addressSnapshot.postal_code}
                </p>
                {order.customerNote ? (
                  <p className="pt-1 text-xs text-muted-foreground">
                    Catatan: {order.customerNote}
                  </p>
                ) : null}
                {order.addressCoordinates ? (
                  <div className="pt-2">
                    <Button variant="outline" size="sm" asChild>
                      <a
                        href={buildGoogleMapsDirectionsUrl(
                          `${order.addressSnapshot.street}, ${order.addressSnapshot.district}, ${order.addressSnapshot.city}`,
                          {
                            lat: order.addressCoordinates.latitude,
                            lng: order.addressCoordinates.longitude,
                          }
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Buka di Google Maps</span>
                      </a>
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          {order.paymentProofSignedUrl ? (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Bukti Transfer</CardTitle>
              </CardHeader>
              <CardContent>
                <Button variant="outline" size="sm" asChild>
                  <a
                    href={order.paymentProofSignedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Lihat Bukti Transfer</span>
                  </a>
                </Button>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      {/* Preferensi Jadwal Pengantaran */}
      <DeliveryPreferenceForm
        orderId={order.id}
        orderStatus={order.status}
        initialDate={order.preferredDeliveryDate}
        initialWindow={order.preferredDeliveryWindow}
      />

      {/* Garis Waktu orders_events */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Riwayat Status Pesanan</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-4">
            {order.events.map((ev, idx) => (
              <li key={ev.id} className="flex gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-primary">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <OrderStatusBadge status={ev.toStatus} />
                    <span className="text-xs text-muted-foreground">
                      {formatOrderDateTime(ev.createdAt)}
                    </span>
                  </div>
                  {ev.note ? (
                    <p className="text-sm text-muted-foreground">{ev.note}</p>
                  ) : null}
                  {idx < order.events.length - 1 ? (
                    <Separator className="mt-3" />
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
