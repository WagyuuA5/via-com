"use client";

import { useAdminPath } from "@/components/admin/admin-surface-context";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  MapPin,
  MessageCircle,
  Printer,
  Truck,
  XCircle,
} from "lucide-react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { FormSection } from "@/components/admin/form-section";
import { ToastBanner } from "@/components/admin/status-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  adminAddInternalNoteAction,
  adminCancelOrderAction,
  adminConfirmDeliveryAction,
  adminMarkRefundedAction,
  adminUpdateOrderStatusAction,
  adminVerifyPaymentAction,
} from "@/features/admin/actions-9b";
import type {
  AdminOrderDetail,
  DeliveryScheduleSetting,
} from "@/features/admin/types";
import { formatRupiah } from "@/features/catalog/utils";
import { buildOpenStreetMapUrl } from "@/features/delivery/utils";
import { formatOrderDateTime } from "@/features/orders/utils";

type Props = {
  order: AdminOrderDetail;
  schedule: DeliveryScheduleSetting;
};

export function OrderDetailClient({ order, schedule }: Props) {
  const toAdmin = useAdminPath();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  // Verifikasi pembayaran
  const [receivedAmount, setReceivedAmount] = useState(String(order.total));
  const [verifyNote, setVerifyNote] = useState("");
  const [rejectNote, setRejectNote] = useState("");

  // Update status (shipped / delivered)
  const [courier, setCourier] = useState(order.courierName ?? "Kurir Internal");
  const [tracking, setTracking] = useState(order.trackingNumber ?? "");
  const [shipNote, setShipNote] = useState("");

  // Konfirmasi jadwal kirim
  const [confirmDate, setConfirmDate] = useState(
    order.confirmedDeliveryDate ?? order.preferredDeliveryDate ?? ""
  );
  const [confirmWindow, setConfirmWindow] = useState(
    order.confirmedDeliveryWindow ??
      order.preferredDeliveryWindow ??
      schedule.windows[0]?.key ??
      "pagi"
  );
  const [confirmDeliveryNote, setConfirmDeliveryNote] = useState("");

  // Dialog batal & refund
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelRefundFlag, setCancelRefundFlag] = useState(
    order.paymentStatus === "paid"
  );

  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState(
    String(order.paidAmount ?? order.total)
  );
  const [refundNote, setRefundNote] = useState("");

  // Catatan internal
  const [internalNote, setInternalNote] = useState("");

  const canVerify =
    order.status === "pending" && order.paymentStatus === "proof_submitted";
  const canShip = order.status === "processing";
  const canDeliver = order.status === "shipped";
  const canConfirmDelivery =
    order.status === "processing" || order.status === "shipped";
  const canCancel =
    order.status === "pending" ||
    order.status === "paid" ||
    order.status === "processing";
  const canMarkRefund =
    order.status === "cancelled" && order.paymentStatus === "paid";

  const cleanPhone = (order.addressSnapshot?.phone ?? "").replace(/\D/g, "");
  const waPhone = cleanPhone.startsWith("0")
    ? `62${cleanPhone.slice(1)}`
    : cleanPhone;
  const waHref = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
        `Halo ${order.addressSnapshot?.recipient ?? order.customerName}, kami dari tim Via Computama mengonfirmasi pesanan ${order.orderNumber}.`
      )}`
    : null;

  const isPdfProof = order.paymentProofPath?.toLowerCase().endsWith(".pdf");

  function runAction(fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) {
    setFeedback(null);
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error ?? "Gagal memproses aksi." });
        return;
      }
      setFeedback({ ok: true, text: res.message ?? "Berhasil." });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <ToastBanner ok={feedback?.ok ?? false} message={feedback?.text ?? null} />

      {/* Header status & tautan cetak */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">Status: {order.status}</Badge>
          <Badge
            variant={
              order.paymentStatus === "paid"
                ? "success"
                : order.paymentStatus === "proof_submitted"
                  ? "warning"
                  : order.paymentStatus === "failed"
                    ? "destructive"
                    : "outline"
            }
          >
            Pembayaran: {order.paymentStatus}
          </Badge>
          {order.paymentCode ? (
            <Badge variant="outline">Kode Unik: {order.paymentCode}</Badge>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={toAdmin(`/pesanan/${order.id}/surat-jalan`)}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Surat Jalan</span>
            </Link>
          </Button>
          {waHref ? (
            <Button variant="outline" size="sm" asChild>
              <a href={waHref} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-4 w-4 text-emerald-600" />
                <span>Hubungi via WhatsApp</span>
              </a>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Ringkasan item & alamat */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Rincian Item & Pembayaran</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="divide-y divide-border">
              {order.items.map((it) => (
                <div key={it.id} className="flex justify-between py-2">
                  <div>
                    <p className="font-medium text-foreground">
                      {it.nameSnapshot}
                    </p>
                    <p className="text-muted-foreground">
                      {it.qty} × {formatRupiah(it.priceSnapshot)}
                    </p>
                  </div>
                  <p className="font-medium tabular-nums">
                    {formatRupiah(it.priceSnapshot * it.qty)}
                  </p>
                </div>
              ))}
            </div>
            <div className="space-y-1 border-t border-border pt-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatRupiah(order.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Ongkos Kirim</span>
                <span>{formatRupiah(order.shippingFee)}</span>
              </div>
              {order.paymentCode ? (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Kode Unik</span>
                  <span>+{order.paymentCode}</span>
                </div>
              ) : null}
              <div className="flex justify-between pt-1 text-sm font-bold">
                <span>Total Tagihan</span>
                <span>{formatRupiah(order.total)}</span>
              </div>
              {order.paidAmount !== null ? (
                <div className="flex justify-between text-emerald-700">
                  <span>Diverifikasi Dibayar</span>
                  <span>
                    {formatRupiah(order.paidAmount)} (oleh{" "}
                    {order.verifiedByName ?? "Admin"})
                  </span>
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Alamat Pengiriman (Snapshot)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs">
            <p className="text-sm font-semibold text-foreground">
              {order.addressSnapshot?.recipient ?? order.customerName}
            </p>
            <p className="text-muted-foreground">
              {order.customerEmail} · {order.addressSnapshot?.phone ?? "-"}
            </p>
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
            {order.addressSnapshot?.latitude &&
            order.addressSnapshot?.longitude ? (
              <Button variant="outline" size="sm" asChild className="mt-2">
                <a
                  href={buildOpenStreetMapUrl(
                    order.addressSnapshot.latitude,
                    order.addressSnapshot.longitude
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Buka Titik di Peta</span>
                </a>
              </Button>
            ) : null}
            {order.customerNote ? (
              <p className="mt-2 rounded-lg bg-muted/40 p-2">
                Catatan pelanggan: {order.customerNote}
              </p>
            ) : null}
            <div className="pt-2 text-muted-foreground">
              <p>
                Preferensi pelanggan:{" "}
                <strong className="text-foreground">
                  {order.preferredDeliveryDate
                    ? `${order.preferredDeliveryDate} (${order.preferredDeliveryWindow ?? "-"})`
                    : "Belum diisi"}
                </strong>
              </p>
              {order.confirmedDeliveryDate ? (
                <p className="text-emerald-700">
                  Jadwal terkonfirmasi:{" "}
                  <strong>
                    {order.confirmedDeliveryDate} (
                    {order.confirmedDeliveryWindow ?? "-"})
                  </strong>
                </p>
              ) : null}
              {order.courierName ? (
                <p>
                  Kurir: <strong>{order.courierName}</strong>
                  {order.trackingNumber ? ` · Resi: ${order.trackingNumber}` : ""}
                </p>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bukti Transfer & Verifikasi Pembayaran */}
      {order.paymentProofPath ? (
        <FormSection
          title="Bukti Transfer Pembayaran"
          description="Tautan pratinjau memakai signed URL berumur 5 menit dari bucket privat payment-proofs."
        >
          {order.paymentProofSignedUrl ? (
            <div className="space-y-2">
              {isPdfProof ? (
                <Button variant="outline" size="sm" asChild>
                  <a
                    href={order.paymentProofSignedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>Buka Bukti Transfer (PDF)</span>
                  </a>
                </Button>
              ) : (
                <a
                  href={order.paymentProofSignedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block overflow-hidden rounded-xl border border-border"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={order.paymentProofSignedUrl}
                    alt={`Bukti transfer ${order.orderNumber}`}
                    className="max-h-80 w-auto object-contain"
                  />
                </a>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Gagal memuat pratinjau bukti transfer.
            </p>
          )}

          {canVerify ? (
            <div className="grid grid-cols-1 gap-4 pt-3 lg:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                <p className="text-sm font-semibold text-emerald-900">
                  Setujui Pembayaran
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="ver-amt">Jumlah Diterima (IDR)</Label>
                  <Input
                    id="ver-amt"
                    type="number"
                    value={receivedAmount}
                    onChange={(e) => setReceivedAmount(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Tagihan: {formatRupiah(order.total)}. Jika melebihi tagihan,
                    wajib isi catatan penjelasan.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ver-note">Catatan Verifikasi (Opsional)</Label>
                  <Input
                    id="ver-note"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Mutasi BCA cocok"
                  />
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  isLoading={isPending}
                  onClick={() =>
                    runAction(() =>
                      adminVerifyPaymentAction({
                        orderId: order.id,
                        approve: true,
                        receivedAmount: Number(receivedAmount),
                        note: verifyNote,
                      })
                    )
                  }
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Setujui & Proses Pesanan</span>
                </Button>
              </div>

              <div className="space-y-3 rounded-xl border border-red-200 bg-red-50/40 p-4">
                <p className="text-sm font-semibold text-red-900">
                  Tolak Bukti Pembayaran
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="rej-note">
                    Alasan Penolakan (Wajib, tampil ke pelanggan)
                  </Label>
                  <Textarea
                    id="rej-note"
                    rows={3}
                    value={rejectNote}
                    onChange={(e) => setRejectNote(e.target.value)}
                    placeholder="Nominal transfer tidak sesuai atau gambar buram."
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="border-destructive text-destructive hover:bg-destructive/10"
                  size="sm"
                  isLoading={isPending}
                  onClick={() =>
                    runAction(() =>
                      adminVerifyPaymentAction({
                        orderId: order.id,
                        approve: false,
                        note: rejectNote,
                      })
                    )
                  }
                >
                  <XCircle className="h-4 w-4" />
                  <span>Tolak Bukti (Minta Unggah Ulang)</span>
                </Button>
              </div>
            </div>
          ) : null}
        </FormSection>
      ) : null}

      {/* Konfirmasi Jadwal & Status Pengiriman */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {canConfirmDelivery ? (
          <FormSection
            title="Konfirmasi Jadwal Pengantaran"
            description="Mengikuti hari layanan dan daftar hari libur dari /admin/pengaturan."
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="del-date">Tanggal Terkonfirmasi</Label>
                <Input
                  id="del-date"
                  type="date"
                  value={confirmDate}
                  onChange={(e) => setConfirmDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="del-win">Jendela Waktu</Label>
                <select
                  id="del-win"
                  value={confirmWindow}
                  onChange={(e) => setConfirmWindow(e.target.value)}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  {schedule.windows.map((w) => (
                    <option key={w.key} value={w.key}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="del-note">Catatan Jadwal (Opsional)</Label>
              <Input
                id="del-note"
                value={confirmDeliveryNote}
                onChange={(e) => setConfirmDeliveryNote(e.target.value)}
                placeholder="Kurir menghubungi 30 menit sebelum tiba"
              />
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={isPending}
              onClick={() =>
                runAction(() =>
                  adminConfirmDeliveryAction({
                    orderId: order.id,
                    date: confirmDate,
                    window: confirmWindow,
                    note: confirmDeliveryNote,
                  })
                )
              }
            >
              Konfirmasi Jadwal Kirim
            </Button>
          </FormSection>
        ) : null}

        {canShip || canDeliver ? (
          <FormSection
            title="Pembaruan Status Pengiriman"
            description="Transisi ketat: processing → shipped → delivered."
          >
            {canShip ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="ord-courier">Nama Kurir</Label>
                    <Input
                      id="ord-courier"
                      value={courier}
                      onChange={(e) => setCourier(e.target.value)}
                      placeholder="Kurir Internal / JNE / Paxel"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ord-track">Nomor Resi</Label>
                    <Input
                      id="ord-track"
                      value={tracking}
                      onChange={(e) => setTracking(e.target.value)}
                      placeholder="Wajib untuk kurir eksternal"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ord-ship-note">
                    Catatan Pengiriman (Wajib jika Kurir Internal tanpa resi)
                  </Label>
                  <Input
                    id="ord-ship-note"
                    value={shipNote}
                    onChange={(e) => setShipNote(e.target.value)}
                    placeholder="Diantar armada Via Computama (Budi)"
                  />
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  isLoading={isPending}
                  onClick={() =>
                    runAction(() =>
                      adminUpdateOrderStatusAction({
                        orderId: order.id,
                        toStatus: "shipped",
                        courier,
                        tracking,
                        note: shipNote,
                      })
                    )
                  }
                >
                  <Truck className="h-4 w-4" />
                  <span>Tandai Dikirim (Shipped)</span>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="ord-deliv-note">
                    Catatan Serah Terima (Opsional)
                  </Label>
                  <Input
                    id="ord-deliv-note"
                    value={shipNote}
                    onChange={(e) => setShipNote(e.target.value)}
                    placeholder="Diterima langsung oleh penerima"
                  />
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  isLoading={isPending}
                  onClick={() =>
                    runAction(() =>
                      adminUpdateOrderStatusAction({
                        orderId: order.id,
                        toStatus: "delivered",
                        note: shipNote,
                      })
                    )
                  }
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Tandai Selesai / Diterima (Delivered)</span>
                </Button>
              </div>
            )}
          </FormSection>
        ) : null}
      </div>

      {/* Pembatalan & Refund */}
      {canCancel || canMarkRefund ? (
        <Card className="border-destructive/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-destructive">
              Pembatalan & Pengembalian Dana
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {canCancel ? (
              <Button
                type="button"
                variant="outline"
                className="border-destructive text-destructive hover:bg-destructive/10"
                size="sm"
                onClick={() => setCancelOpen(true)}
              >
                Batalkan Pesanan (Kembalikan Stok)
              </Button>
            ) : null}
            {canMarkRefund ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRefundOpen(true)}
              >
                Tandai Sudah Refund
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {/* Garis Waktu & Catatan Internal */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Garis Waktu Pesanan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {order.events.map((ev) => (
              <div
                key={ev.id}
                className="rounded-xl border border-border/70 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline">
                    {ev.fromStatus ? `${ev.fromStatus} → ` : ""}
                    {ev.toStatus}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">
                    {formatOrderDateTime(ev.createdAt)}
                  </span>
                </div>
                {ev.note ? <p>{ev.note}</p> : null}
                <p className="text-[11px] text-muted-foreground">
                  Oleh: {ev.actorName}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Catatan Internal (Hanya Admin)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!internalNote.trim()) return;
                runAction(async () => {
                  const res = await adminAddInternalNoteAction({
                    entityType: "order",
                    entityId: order.id,
                    note: internalNote,
                  });
                  if (res.ok) setInternalNote("");
                  return res;
                });
              }}
              className="space-y-2"
            >
              <Textarea
                rows={2}
                placeholder="Catatan internal untuk tim operasional..."
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
              />
              <Button
                type="submit"
                variant="outline"
                size="sm"
                isLoading={isPending}
              >
                Simpan Catatan Internal
              </Button>
            </form>
            <div className="space-y-2 text-xs">
              {order.internalNotes.length === 0 ? (
                <p className="text-muted-foreground">
                  Belum ada catatan internal.
                </p>
              ) : (
                order.internalNotes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-1"
                  >
                    <p>{n.note}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {n.actorName} · {formatOrderDateTime(n.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dialog Pembatalan */}
      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title={`Batalkan Pesanan ${order.orderNumber}?`}
        description="Stok jual akan dikembalikan secara otomatis ke buku besar stock_movements. Aksi ini tidak dapat dibatalkan."
        confirmLabel="Ya, Batalkan Pesanan"
        variant="destructive"
        isLoading={isPending}
        onConfirm={() =>
          runAction(async () => {
            const res = await adminCancelOrderAction({
              orderId: order.id,
              reason: cancelReason,
              refund: cancelRefundFlag,
            });
            if (res.ok) setCancelOpen(false);
            return res;
          })
        }
      >
        <div className="space-y-3 pt-2">
          <div className="space-y-1">
            <Label htmlFor="cancel-reason">Alasan Pembatalan (Wajib)</Label>
            <Textarea
              id="cancel-reason"
              rows={2}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </div>
          {order.paymentStatus === "paid" ? (
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={cancelRefundFlag}
                onChange={(e) => setCancelRefundFlag(e.target.checked)}
              />
              <span>Tandai pesanan ini perlu pengembalian dana (refund manual)</span>
            </label>
          ) : null}
        </div>
      </ConfirmDialog>

      {/* Dialog Refund */}
      <ConfirmDialog
        open={refundOpen}
        onOpenChange={setRefundOpen}
        title={`Catat Pengembalian Dana ${order.orderNumber}`}
        description="Pastikan transfer pengembalian dana ke pelanggan sudah dilakukan secara manual sebelum mencatat status refunded."
        confirmLabel="Simpan Status Refunded"
        variant="primary"
        isLoading={isPending}
        onConfirm={() =>
          runAction(async () => {
            const res = await adminMarkRefundedAction({
              orderId: order.id,
              amount: Number(refundAmount),
              note: refundNote,
            });
            if (res.ok) setRefundOpen(false);
            return res;
          })
        }
      >
        <div className="space-y-3 pt-2">
          <div className="space-y-1">
            <Label htmlFor="ref-amt">Nominal Refund (IDR)</Label>
            <Input
              id="ref-amt"
              type="number"
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ref-note">Referensi / Catatan Transfer Refund</Label>
            <Textarea
              id="ref-note"
              rows={2}
              value={refundNote}
              onChange={(e) => setRefundNote(e.target.value)}
              placeholder="Transfer BCA ref #123456 pada 6 Des 2026"
            />
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}
