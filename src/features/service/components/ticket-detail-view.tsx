"use client";

import { useState, useTransition } from "react";
import { Link } from "@/lib/i18n/navigation";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  MessageSquarePlus,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { formatOrderDateTime } from "@/features/orders/utils";
import { SITE_CONFIG } from "@/lib/site-config";
import {
  addTicketNoteAction,
  cancelServiceTicketAction,
  respondServiceEstimateAction,
} from "../actions";
import type { ServiceTicketDetail } from "../types";
import { TicketStatusBadge } from "./ticket-status-badge";

export function TicketDetailView({ ticket }: { ticket: ServiceTicketDetail }) {
  const t = useTranslations("service");
  const router = useRouter();
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [estError, setEstError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRespondEstimate(approve: boolean) {
    setEstError(null);
    startTransition(async () => {
      const res = await respondServiceEstimateAction(ticket.id, approve);
      if (!res.success) {
        setEstError(res.message ?? "Gagal mengirim jawaban estimasi.");
        return;
      }
      router.refresh();
    });
  }

  const canAddNote =
    ticket.status !== "closed" && ticket.status !== "cancelled";
  const canCancel = ticket.status === "open";

  function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    setNoteError(null);
    if (!note.trim()) {
      setNoteError("Tulis catatan terlebih dahulu.");
      return;
    }

    startTransition(async () => {
      const res = await addTicketNoteAction({
        ticketId: ticket.id,
        note: note.trim(),
      });
      if (!res.success) {
        setNoteError(res.message ?? "Gagal menambahkan catatan.");
        return;
      }
      setNote("");
      router.refresh();
    });
  }

  function handleCancel() {
    setCancelError(null);
    startTransition(async () => {
      const res = await cancelServiceTicketAction(ticket.id);
      if (!res.success) {
        setCancelError(res.message ?? "Gagal membatalkan tiket.");
        return;
      }
      setShowCancelConfirm(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button variant="ghost" size="sm" asChild className="-ml-3">
          <Link href="/akun/servis">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t("backToList")}</span>
          </Link>
        </Button>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="vcom-h2 font-bold text-foreground">
                {ticket.ticketNumber}
              </h1>
              <TicketStatusBadge status={ticket.status} />
              {ticket.ticketType === "warranty_claim" ? (
                <Badge variant="success" className="gap-1">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  <span>{t("typeWarranty")}</span>
                </Badge>
              ) : (
                <Badge variant="outline">{t("typeService")}</Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatOrderDateTime(ticket.createdAt)}
            </p>
          </div>

          {canCancel ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowCancelConfirm(true)}
            >
              <XCircle className="h-4 w-4 text-destructive" aria-hidden="true" />
              <span>{t("cancelBtn")}</span>
            </Button>
          ) : null}
        </div>
      </div>

      {showCancelConfirm ? (
        <Card className="border-destructive/40 bg-destructive-subtle/40">
          <CardContent className="space-y-3 p-5">
            <p className="text-sm font-semibold text-foreground">
              {t("cancelConfirmTitle")}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("cancelConfirmDesc")}
            </p>
            {cancelError ? (
              <p role="alert" className="text-xs text-destructive">
                {cancelError}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="bg-destructive text-white hover:bg-destructive/90"
                isLoading={isPending}
                onClick={handleCancel}
              >
                Ya, Batalkan Tiket
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowCancelConfirm(false)}
                disabled={isPending}
              >
                Tutup
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Informasi Perangkat & Keluhan */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Detail Perangkat & Keluhan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Perangkat</dt>
                <dd className="font-semibold text-foreground">
                  {ticket.deviceType} · {ticket.brand} {ticket.model ?? ""}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Kategori</dt>
                <dd className="font-medium text-foreground">
                  {t(`categories.${ticket.category}`)}
                </dd>
              </div>
              {ticket.serialNumber ? (
                <div>
                  <dt className="text-xs text-muted-foreground">Nomor Seri</dt>
                  <dd className="font-mono text-foreground">
                    {ticket.serialNumber}
                  </dd>
                </div>
              ) : null}
              <div>
                <dt className="text-xs text-muted-foreground">
                  Metode Penyerahan
                </dt>
                <dd className="text-foreground">
                  {ticket.pickupMethod === "jemput"
                    ? t("pickupJemput")
                    : t("pickupDropoff")}
                </dd>
              </div>
            </dl>

            <Separator />

            <div>
              <p className="text-xs text-muted-foreground">Deskripsi Kendala</p>
              <p className="mt-1 whitespace-pre-line text-foreground">
                {ticket.issueDescription}
              </p>
            </div>

            <p className="text-xs text-muted-foreground">
              {SITE_CONFIG.serviceConfig.costNotice}
            </p>

            {ticket.estimateStatus !== "none" && ticket.estimatedCost != null && (
              <div className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">Estimasi Biaya Perbaikan</p>
                  <Badge
                    variant={
                      ticket.estimateStatus === "approved"
                        ? "success"
                        : ticket.estimateStatus === "declined"
                          ? "destructive"
                          : "warning"
                    }
                  >
                    {ticket.estimateStatus === "proposed"
                      ? "Menunggu Persetujuan Anda"
                      : ticket.estimateStatus === "approved"
                        ? "Disetujui"
                        : "Ditolak"}
                  </Badge>
                </div>
                <p className="text-lg font-bold tabular-nums">
                  Rp {Math.round(ticket.estimatedCost).toLocaleString("id-ID")}
                </p>
                {ticket.estimateNote && (
                  <p className="text-xs text-muted-foreground">{ticket.estimateNote}</p>
                )}
                {ticket.estimateValidUntil && (
                  <p className="text-xs text-muted-foreground">
                    Berlaku sampai: {ticket.estimateValidUntil}
                  </p>
                )}
                {estError && <p className="text-xs text-destructive">{estError}</p>}
                {ticket.estimateStatus === "proposed" && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleRespondEstimate(true)}
                    >
                      Setujui Estimasi
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => handleRespondEstimate(false)}
                    >
                      Tolak Estimasi
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Foto Kondisi ({ticket.photos.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {ticket.photos.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Tidak ada foto dilampirkan.
              </p>
            ) : (
              <ul className="space-y-2">
                {ticket.photos.map((photo, idx) => (
                  <li key={photo.path}>
                    {photo.signedUrl ? (
                      <Button variant="outline" size="sm" asChild className="w-full justify-between">
                        <a
                          href={photo.signedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span>Foto Perangkat #{idx + 1}</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Garis Waktu & Catatan Pelanggan */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("timelineTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <ol className="space-y-4">
            {ticket.events.map((ev, idx) => (
              <li key={ev.id} className="flex gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-primary">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <TicketStatusBadge status={ev.status} />
                    {ev.eventType === "customer_note" ? (
                      <Badge variant="outline">Catatan Pelanggan</Badge>
                    ) : null}
                    <span className="text-xs text-muted-foreground">
                      {formatOrderDateTime(ev.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-foreground">{ev.note}</p>
                  {idx < ticket.events.length - 1 ? (
                    <Separator className="mt-3" />
                  ) : null}
                </div>
              </li>
            ))}
          </ol>

          {canAddNote ? (
            <form onSubmit={handleAddNote} className="space-y-3 border-t border-border pt-4">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <MessageSquarePlus className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{t("addNoteTitle")}</span>
              </p>
              <Textarea
                rows={3}
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  setNoteError(null);
                }}
                placeholder={t("addNotePlaceholder")}
                maxLength={1000}
              />
              {noteError ? (
                <p role="alert" className="text-xs text-destructive">
                  {noteError}
                </p>
              ) : null}
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isPending}
                disabled={isPending || !note.trim()}
              >
                {t("addNoteBtn")}
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
