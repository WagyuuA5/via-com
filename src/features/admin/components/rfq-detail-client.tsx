"use client";

import { useAdminPath } from "@/components/admin/admin-surface-context";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileDown,
  MessageCircle,
  Plus,
  Printer,
  Send,
  Trash2,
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
  adminQuoteRfqAction,
  adminSetRfqStatusAction,
} from "@/features/admin/actions-9b";
import {
  calculateQuoteTotals,
  getAllowedAdminRfqTransitions,
} from "@/features/admin/schemas";
import type { AdminRfqDetail, RfqStatusValue } from "@/features/admin/types";
import { formatRupiah } from "@/features/catalog/utils";
import { formatOrderDateTime } from "@/features/orders/utils";

const STATUS_LABEL: Record<RfqStatusValue, string> = {
  draft: "Draf",
  submitted: "Menunggu Penawaran",
  quoted: "Penawaran Dikirim",
  negotiating: "Negosiasi",
  accepted: "Disetujui Pelanggan",
  rejected: "Ditolak",
  cancelled: "Dibatalkan",
  expired: "Kedaluwarsa",
};

type Props = {
  rfq: AdminRfqDetail;
  defaultValidUntil: string;
};

export function RfqDetailClient({ rfq, defaultValidUntil }: Props) {
  const toAdmin = useAdminPath();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  // Form penawaran (unit_price_quoted = IDR per unit per hari)
  const [unitPrices, setUnitPrices] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const item of rfq.items) {
      const val = item.unitPriceQuoted ?? item.indicativePerDay ?? 0;
      init[item.id] = val > 0 ? String(val) : "";
    }
    return init;
  });
  const [adjustments, setAdjustments] = useState<
    { reason: string; amount: string }[]
  >([]);
  const [validUntil, setValidUntil] = useState(
    rfq.quoteValidUntil ?? defaultValidUntil
  );
  const [quoteNote, setQuoteNote] = useState("");

  // Transisi status + dialog
  const [pendingStatus, setPendingStatus] = useState<RfqStatusValue | null>(
    null
  );
  const [statusNote, setStatusNote] = useState("");

  // Catatan internal
  const [internalNote, setInternalNote] = useState("");

  const canQuote = rfq.status === "submitted" || rfq.status === "negotiating";
  const allowedNext = getAllowedAdminRfqTransitions(rfq.status);

  const previewCalc = useMemo(() => {
    const items = rfq.items.map((it) => ({
      unitPricePerDay: Number(unitPrices[it.id] ?? 0),
      quantity: it.quantity,
    }));
    const adjs = adjustments
      .filter((a) => a.reason.trim() || a.amount.trim())
      .map((a) => ({
        reason: a.reason,
        amount: Number(a.amount || 0),
      }));
    return calculateQuoteTotals(items, rfq.durationDays, adjs);
  }, [rfq.items, rfq.durationDays, unitPrices, adjustments]);

  const cleanWa = rfq.contactPhone.replace(/\D/g, "");
  const waNumber = cleanWa.startsWith("0") ? `62${cleanWa.slice(1)}` : cleanWa;
  const waHref = waNumber
    ? `https://wa.me/${waNumber}?text=${encodeURIComponent(
        `Halo ${rfq.contactName} dari ${rfq.companyName}, kami dari tim Via Computama menindaklanjuti permintaan penawaran ${rfq.rfqNumber}.`
      )}`
    : null;

  function handleSendQuote(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await adminQuoteRfqAction({
        rfqId: rfq.id,
        durationDays: rfq.durationDays,
        items: rfq.items.map((it) => ({
          rfqItemId: it.id,
          unitPricePerDay: Number(unitPrices[it.id] ?? 0),
          quantity: it.quantity,
        })),
        adjustments: adjustments
          .filter((a) => a.reason.trim() || a.amount.trim())
          .map((a) => ({
            reason: a.reason.trim(),
            amount: Number(a.amount || 0),
          })),
        validUntil,
        note: quoteNote,
      });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: res.message ?? "Penawaran dikirim." });
      setQuoteNote("");
      router.refresh();
    });
  }

  function handleConfirmStatus() {
    if (!pendingStatus) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await adminSetRfqStatusAction({
        rfqId: rfq.id,
        toStatus: pendingStatus,
        note: statusNote,
      });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
      } else {
        setFeedback({ ok: true, text: res.message ?? "Status diperbarui." });
        setPendingStatus(null);
        setStatusNote("");
        router.refresh();
      }
    });
  }

  function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!internalNote.trim()) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await adminAddInternalNoteAction({
        entityType: "rfq",
        entityId: rfq.id,
        note: internalNote,
      });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
      } else {
        setInternalNote("");
        setFeedback({ ok: true, text: "Catatan internal ditambahkan." });
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <ToastBanner ok={feedback?.ok ?? false} message={feedback?.text ?? null} />

      {/* Aksi cepat atas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">
            Status: {STATUS_LABEL[rfq.status] ?? rfq.status}
          </Badge>
          {rfq.quoteVersion > 0 ? (
            <Badge variant="secondary">Penawaran v{rfq.quoteVersion}</Badge>
          ) : null}
          {rfq.quoteValidUntil ? (
            <Badge variant="outline">Berlaku s.d. {rfq.quoteValidUntil}</Badge>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {rfq.quoteVersion > 0 ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={toAdmin(`/rfq/${rfq.id}/penawaran`)}>
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>Cetak Penawaran</span>
              </Link>
            </Button>
          ) : null}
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

      {/* Info perusahaan & pengiriman */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Data Perusahaan & Pemohon</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <p className="font-semibold text-foreground">{rfq.companyName}</p>
            {rfq.companyNpwp ? (
              <p className="text-xs text-muted-foreground">
                NPWP: {rfq.companyNpwp}
              </p>
            ) : null}
            <p className="text-xs">
              PIC: {rfq.contactName}
              {rfq.contactRole ? ` (${rfq.contactRole})` : ""}
            </p>
            <p className="text-xs text-muted-foreground">
              {rfq.contactEmail} · {rfq.contactPhone}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Pengiriman & Durasi Sewa</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <p className="text-xs">{rfq.deliveryAddress}</p>
            <p className="text-xs font-medium">
              {rfq.city}{" "}
              {rfq.isOutsideJabodetabek ? "(Luar Jabodetabek)" : "(Jabodetabek)"}
            </p>
            <p className="text-xs text-muted-foreground">
              Durasi: <strong className="text-foreground">{rfq.durationDays} hari</strong>
              {rfq.startDate ? ` · Mulai ${rfq.startDate}` : ""}
            </p>
            {rfq.notes ? (
              <p className="rounded-lg bg-muted/40 p-2 text-xs">
                Catatan pemohon: {rfq.notes}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Dokumen terlampir */}
      {rfq.documents.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Dokumen Terlampir</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {rfq.documents.map((doc) => (
              <Button
                key={doc.path}
                variant="outline"
                size="sm"
                asChild
                disabled={!doc.signedUrl}
              >
                <a
                  href={doc.signedUrl ?? "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <FileDown className="h-4 w-4" aria-hidden="true" />
                  <span>{doc.name}</span>
                </a>
              </Button>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Formulir Penawaran (hanya saat submitted / negotiating) */}
      {canQuote ? (
        <form onSubmit={handleSendQuote}>
          <FormSection
            title={
              rfq.quoteVersion > 0
                ? `Buat Revisi Penawaran (v${rfq.quoteVersion + 1})`
                : "Buat Penawaran Resmi (v1)"
            }
            description="Isi harga sewa per unit per hari (IDR/unit/hari). Total akhir dihitung ulang di server = Σ(harga/hari × qty × durasi) + penyesuaian."
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3">Perangkat</th>
                    <th className="py-2 px-2">Indikatif</th>
                    <th className="py-2 px-2 text-right">Qty × Hari</th>
                    <th className="py-2 px-2">Harga / Unit / Hari (IDR)</th>
                    <th className="py-2 pl-2 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rfq.items.map((it) => {
                    const price = Number(unitPrices[it.id] ?? 0);
                    const lineTotal = Math.round(
                      (Number.isFinite(price) ? price : 0) *
                        it.quantity *
                        rfq.durationDays
                    );
                    return (
                      <tr key={it.id}>
                        <td className="py-2.5 pr-3">
                          <p className="font-medium text-foreground">
                            {it.productName}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {it.brand}
                          </p>
                        </td>
                        <td className="py-2.5 px-2 text-[11px] text-muted-foreground">
                          {it.indicativePerDay
                            ? `${formatRupiah(it.indicativePerDay)}/hr`
                            : "-"}
                          <br />
                          {it.indicativePerMonth ? (
                            <button
                              type="button"
                              className="text-primary underline"
                              onClick={() =>
                                setUnitPrices((prev) => ({
                                  ...prev,
                                  [it.id]: String(
                                    Math.round(it.indicativePerMonth! / 30)
                                  ),
                                }))
                              }
                            >
                              Pakai bln÷30 ({formatRupiah(Math.round(it.indicativePerMonth / 30))})
                            </button>
                          ) : null}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums">
                          {it.quantity} × {rfq.durationDays}
                        </td>
                        <td className="py-2.5 px-2">
                          <Input
                            type="number"
                            min={1}
                            step={100}
                            value={unitPrices[it.id] ?? ""}
                            onChange={(e) =>
                              setUnitPrices((prev) => ({
                                ...prev,
                                [it.id]: e.target.value,
                              }))
                            }
                            className="w-36"
                            required
                          />
                        </td>
                        <td className="py-2.5 pl-2 text-right font-medium tabular-nums">
                          {formatRupiah(lineTotal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <Label>Penyesuaian (Diskon negatif / Biaya tambahan positif)</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setAdjustments((prev) => [
                      ...prev,
                      { reason: "", amount: "" },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Baris</span>
                </Button>
              </div>
              {adjustments.map((adj, idx) => (
                <div key={idx} className="flex flex-wrap gap-2">
                  <Input
                    placeholder="Alasan (mis. Diskon volume / Ongkir armada)"
                    value={adj.reason}
                    onChange={(e) =>
                      setAdjustments((prev) =>
                        prev.map((a, i) =>
                          i === idx ? { ...a, reason: e.target.value } : a
                        )
                      )
                    }
                    className="flex-1 min-w-[200px]"
                  />
                  <Input
                    type="number"
                    placeholder="-500000 atau 250000"
                    value={adj.amount}
                    onChange={(e) =>
                      setAdjustments((prev) =>
                        prev.map((a, i) =>
                          i === idx ? { ...a, amount: e.target.value } : a
                        )
                      )
                    }
                    className="w-44"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setAdjustments((prev) => prev.filter((_, i) => i !== idx))
                    }
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="q-valid">Berlaku Sampai</Label>
                <Input
                  id="q-valid"
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="q-note">Catatan untuk Pelanggan (Opsional)</Label>
                <Input
                  id="q-note"
                  placeholder="Termasuk instalasi standar & garansi tukar unit."
                  value={quoteNote}
                  onChange={(e) => setQuoteNote(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 p-4">
              <div>
                <p className="text-xs text-muted-foreground">
                  Estimasi Total Penawaran (dihitung ulang di server)
                </p>
                {previewCalc.ok ? (
                  <p className="text-xl font-bold tabular-nums text-foreground">
                    {formatRupiah(previewCalc.quotedTotal)}
                  </p>
                ) : (
                  <p className="text-xs text-destructive">{previewCalc.error}</p>
                )}
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isPending}
                disabled={!previewCalc.ok}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Kirim Penawaran Resmi</span>
              </Button>
            </div>
          </FormSection>
        </form>
      ) : null}

      {/* Tombol Transisi Status Sesuai Matriks */}
      {allowedNext.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Aksi Status RFQ</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {allowedNext.map((nextSt) => (
              <Button
                key={nextSt}
                type="button"
                variant="outline"
                className={
                  nextSt === "rejected" || nextSt === "cancelled"
                    ? "border-destructive text-destructive hover:bg-destructive/10"
                    : undefined
                }
                size="sm"
                onClick={() => {
                  setPendingStatus(nextSt);
                  setStatusNote("");
                }}
              >
                Ubah ke: {STATUS_LABEL[nextSt]}
              </Button>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Garis Waktu & Catatan Internal */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Garis Waktu & Revisi</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {rfq.events.map((ev) => (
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
                {ev.note ? <p className="text-foreground">{ev.note}</p> : null}
                {ev.metadata ? (
                  <p className="text-[11px] text-primary">
                    Snapshot v{ev.metadata.version}:{" "}
                    {formatRupiah(ev.metadata.quoted_total)} (berlaku s.d.{" "}
                    {ev.metadata.valid_until})
                  </p>
                ) : null}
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
          <CardContent className="space-y-4">
            <form onSubmit={handleAddNote} className="space-y-2">
              <Textarea
                rows={2}
                placeholder="Tambah catatan internal (tidak terlihat pelanggan)..."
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
              {rfq.internalNotes.length === 0 ? (
                <p className="text-muted-foreground">
                  Belum ada catatan internal.
                </p>
              ) : (
                rfq.internalNotes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-1"
                  >
                    <p className="text-foreground">{n.note}</p>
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

      <ConfirmDialog
        open={pendingStatus !== null}
        onOpenChange={(v) => {
          if (!v) setPendingStatus(null);
        }}
        title={
          pendingStatus
            ? `Konfirmasi Ubah Status ke "${STATUS_LABEL[pendingStatus]}"`
            : "Konfirmasi"
        }
        description="Perubahan status RFQ akan dicatat ke garis waktu dan log audit permanen."
        confirmLabel="Ya, Ubah Status"
        variant={
          pendingStatus === "rejected" || pendingStatus === "cancelled"
            ? "destructive"
            : "primary"
        }
        isLoading={isPending}
        onConfirm={handleConfirmStatus}
      >
        <div className="space-y-1.5 pt-2">
          <Label htmlFor="st-note">
            Catatan / Alasan{" "}
            {pendingStatus === "rejected" || pendingStatus === "cancelled"
              ? "(Wajib)"
              : "(Opsional)"}
          </Label>
          <Textarea
            id="st-note"
            rows={2}
            value={statusNote}
            onChange={(e) => setStatusNote(e.target.value)}
            placeholder="Jelaskan alasan perubahan status..."
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
