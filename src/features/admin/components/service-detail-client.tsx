"use client";

import { useAdminPath } from "@/components/admin/admin-surface-context";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageCircle, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  adminProposeEstimateAction,
  adminReplyTicketAction,
  adminSetTicketStatusAction,
} from "../actions-9c";
import {
  canTransitionTicketStatus,
  TICKET_ALLOWED_TRANSITIONS,
  type EstimateStatus,
  type TicketStatus,
} from "../schemas-9c";
import { formatOrderDateTime } from "@/features/orders/utils";

const STATUS_LABELS: Record<string, string> = {
  open: "Terbuka",
  diagnosing: "Diagnosis",
  waiting_parts: "Menunggu Suku Cadang",
  repairing: "Perbaikan",
  done: "Selesai",
  closed: "Ditutup",
  cancelled: "Dibatalkan",
};

interface Props {
  ticket: {
    id: string;
    ticket_number: string;
    ticket_type: string;
    device_type: string;
    brand: string;
    model: string | null;
    serial_number: string | null;
    category: string;
    issue_description: string;
    contact_name: string | null;
    contact_phone: string | null;
    pickup_method: string;
    status: string;
    estimated_cost: number | null;
    estimate_note: string | null;
    estimate_status: string;
    estimate_valid_until: string | null;
    warranty_status_at_submission: string | null;
    created_at: string;
  };
  events: Array<{
    id: string;
    status: string;
    event_type: string;
    note: string;
    is_internal: boolean;
    created_at: string;
  }>;
  warranty: {
    serial_number: string;
    status: string;
    end_date: string;
  } | null;
  signedPhotos: { path: string; url: string }[];
}

export function ServiceDetailClient({
  ticket,
  events,
  warranty,
  signedPhotos,
}: Props) {
  const toAdmin = useAdminPath();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const [statusNote, setStatusNote] = useState("");
  const [replyText, setReplyText] = useState("");
  const [replyInternal, setReplyInternal] = useState(false);

  const [estAmount, setEstAmount] = useState(
    ticket.estimated_cost != null ? String(ticket.estimated_cost) : "",
  );
  const [estNote, setEstNote] = useState(ticket.estimate_note ?? "");
  const [estValidUntil, setEstValidUntil] = useState(ticket.estimate_valid_until ?? "");

  const currentStatus = ticket.status as TicketStatus;
  const estStatus = (ticket.estimate_status ?? "none") as EstimateStatus;
  const allowedNext = TICKET_ALLOWED_TRANSITIONS[currentStatus] ?? [];
  const isClosed = currentStatus === "closed" || currentStatus === "cancelled";

  const waClean = (ticket.contact_phone ?? "").replace(/\D/g, "");
  const waUrl = waClean
    ? `https://wa.me/${waClean.startsWith("0") ? `62${waClean.slice(1)}` : waClean}?text=${encodeURIComponent(
        `Halo ${ticket.contact_name ?? "Pelanggan"}, terkait tiket servis ${ticket.ticket_number} (${ticket.brand} ${ticket.model ?? ticket.device_type}), status saat ini: ${STATUS_LABELS[currentStatus] ?? currentStatus}.`,
      )}`
    : null;

  function handleTransition(to: TicketStatus) {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminSetTicketStatusAction({
        ticketId: ticket.id,
        toStatus: to,
        note: statusNote || undefined,
      });
      if (!res.ok) {
        setFeedback({ type: "err", msg: res.error });
        return;
      }
      setStatusNote("");
      setFeedback({ type: "ok", msg: `Status diubah ke ${STATUS_LABELS[to] ?? to}.` });
      router.refresh();
    });
  }

  function handleReply(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await adminReplyTicketAction({
        ticketId: ticket.id,
        message: replyText,
        isInternal: replyInternal,
      });
      if (!res.ok) {
        setFeedback({ type: "err", msg: res.error });
        return;
      }
      setReplyText("");
      setFeedback({
        type: "ok",
        msg: replyInternal ? "Catatan internal ditambahkan." : "Balasan terkirim ke garis waktu pelanggan.",
      });
      router.refresh();
    });
  }

  function handleEstimate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const amount = Number(estAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      setFeedback({ type: "err", msg: "Masukkan nominal estimasi biaya yang valid (>= 0)." });
      return;
    }
    startTransition(async () => {
      const res = await adminProposeEstimateAction({
        ticketId: ticket.id,
        amount,
        note: estNote || undefined,
        validUntil: estValidUntil || undefined,
      });
      if (!res.ok) {
        setFeedback({ type: "err", msg: res.error });
        return;
      }
      setFeedback({ type: "ok", msg: "Estimasi biaya dikirim ke pelanggan." });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild size="sm" variant="outline">
          <Link href={toAdmin(`/servis/${ticket.id}/tanda-terima`)} target="_blank">
            <Printer className="mr-1.5 h-4 w-4" />
            Cetak Tanda Terima
          </Link>
        </Button>
        {waUrl && (
          <Button asChild size="sm" variant="outline">
            <a href={waUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="mr-1.5 h-4 w-4" />
              Hubungi via WhatsApp
            </a>
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Informasi Perangkat & Keluhan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Perangkat</p>
                  <p className="font-medium">
                    {ticket.device_type} — {ticket.brand} {ticket.model ?? ""}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Nomor Seri</p>
                  <p className="font-mono">{ticket.serial_number ?? "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Kontak</p>
                  <p>
                    {ticket.contact_name ?? "-"} ({ticket.contact_phone ?? "-"})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Metode Serah Terima</p>
                  <p>{ticket.pickup_method}</p>
                </div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Deskripsi Keluhan</p>
                <p className="mt-1 whitespace-pre-wrap rounded-lg bg-muted/40 p-3">
                  {ticket.issue_description}
                </p>
              </div>
              {warranty && (
                <div className="rounded-lg border border-border p-3 text-xs">
                  <p className="font-semibold">Status Garansi</p>
                  <p>
                    Saat pengajuan: <strong>{ticket.warranty_status_at_submission ?? "-"}</strong> |
                    Kini: <strong>{warranty.status}</strong> (s.d. {warranty.end_date})
                  </p>
                </div>
              )}
              {signedPhotos.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">Foto Lampiran</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {signedPhotos.map((ph) => (
                      <a
                        key={ph.path}
                        href={ph.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block overflow-hidden rounded-lg border border-border"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={ph.url}
                          alt="Foto perangkat servis"
                          className="h-28 w-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Garis Waktu Tiket</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className={`rounded-lg border p-3 text-sm ${
                    ev.is_internal
                      ? "border-amber-300 bg-amber-50/70 dark:bg-amber-950/30"
                      : "border-border bg-background"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5">
                      <Badge variant={ev.is_internal ? "warning" : "secondary"}>
                        {ev.is_internal ? "Internal (tidak terlihat pelanggan)" : ev.event_type}
                      </Badge>
                      <span className="text-muted-foreground">
                        {STATUS_LABELS[ev.status] ?? ev.status}
                      </span>
                    </div>
                    <span className="text-muted-foreground">
                      {formatOrderDateTime(ev.created_at)}
                    </span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap">{ev.note}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-5">
          {!isClosed && allowedNext.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Ubah Status Tiket</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="statusNote">Catatan transisi (opsional)</Label>
                  <Input
                    id="statusNote"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="Contoh: Diagnosa awal motherboard..."
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {allowedNext.map((next) => {
                    const check = canTransitionTicketStatus(currentStatus, next, estStatus);
                    return (
                      <Button
                        key={next}
                        size="sm"
                        variant={next === "cancelled" ? "outline" : "primary"}
                        disabled={isPending || !check.allowed}
                        title={check.reason}
                        onClick={() => handleTransition(next)}
                      >
                        Ke {STATUS_LABELS[next] ?? next}
                      </Button>
                    );
                  })}
                </div>
                {estStatus === "proposed" && allowedNext.includes("repairing") && (
                  <p className="text-xs text-amber-700">
                    Tombol ke Perbaikan terkunci sampai pelanggan menjawab estimasi biaya.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {(currentStatus === "diagnosing" || currentStatus === "waiting_parts") && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Estimasi Biaya Servis</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleEstimate} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="estAmount">Estimasi Biaya (Rp)</Label>
                    <Input
                      id="estAmount"
                      type="number"
                      min={0}
                      value={estAmount}
                      onChange={(e) => setEstAmount(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="estValid">Berlaku Sampai</Label>
                    <Input
                      id="estValid"
                      type="date"
                      value={estValidUntil}
                      onChange={(e) => setEstValidUntil(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="estNote">Rincian / Catatan Estimasi</Label>
                    <Textarea
                      id="estNote"
                      rows={3}
                      value={estNote}
                      onChange={(e) => setEstNote(e.target.value)}
                      placeholder="Rincian penggantian komponen & jasa..."
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={isPending}>
                    Kirim Estimasi ke Pelanggan
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {!isClosed && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Balasan & Catatan Internal</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleReply} className="space-y-3">
                  <Textarea
                    rows={3}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Tulis balasan untuk pelanggan atau catatan internal teknisi..."
                    required
                  />
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={replyInternal}
                      onChange={(e) => setReplyInternal(e.target.checked)}
                    />
                    Tandai sebagai catatan internal (tidak tampil di akun pelanggan)
                  </label>
                  <Button type="submit" size="sm" disabled={isPending}>
                    {replyInternal ? "Simpan Catatan Internal" : "Kirim Balasan"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
