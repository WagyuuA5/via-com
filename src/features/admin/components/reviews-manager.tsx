"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  Check,
  EyeOff,
  MessageSquareReply,
  Search,
  Sparkles,
  Star,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { adminModerateReviewAction } from "@/features/admin/actions-11c";
import {
  REVIEW_REJECTION_LABELS,
  REVIEW_SERVICE_LABELS,
  type AdminReview,
  type ReviewRejectionReason,
  type ReviewServiceType,
} from "@/features/reviews/types";

type ReviewsManagerProps = {
  initialReviews: AdminReview[];
};

const REJECTION_OPTIONS: ReviewRejectionReason[] = [
  "spam",
  "kata_kasar",
  "data_pribadi",
  "tidak_relevan",
];

const SERVICE_OPTIONS: ReviewServiceType[] = [
  "sewa",
  "pembelian",
  "servis",
  "garansi",
  "pengantaran",
];

export function ReviewsManager({ initialReviews }: ReviewsManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [ratingFilter, setRatingFilter] = useState<string>("all");
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] =
    useState<ReviewRejectionReason>("spam");
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const filtered = initialReviews.filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (ratingFilter !== "all" && r.rating !== Number(ratingFilter)) return false;
    if (serviceFilter !== "all" && r.serviceType !== serviceFilter) return false;
    const q = search.trim().toLowerCase();
    if (
      q &&
      !r.displayName.toLowerCase().includes(q) &&
      !r.content.toLowerCase().includes(q) &&
      !(r.company ?? "").toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  function runModeration(payload: Parameters<typeof adminModerateReviewAction>[0]) {
    setNotice(null);
    startTransition(async () => {
      const res = await adminModerateReviewAction(payload);
      if (!res.ok) {
        setNotice({ type: "err", text: res.error });
        return;
      }
      setNotice({ type: "ok", text: res.message ?? "Moderasi ulasan berhasil." });
      setRejectingId(null);
      setReplyingId(null);
      setReplyText("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {notice ? (
        <div
          role="status"
          className={
            notice.type === "ok"
              ? "rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              : "rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          }
        >
          {notice.text}
        </div>
      ) : null}

      {/* Aturan moderasi */}
      <div className="rounded-xl border border-border bg-surface p-4 text-xs text-muted-foreground">
        <strong className="text-foreground">Kebijakan Moderasi:</strong> Admin
        tidak dapat mengubah rating atau isi ulasan pelanggan. Penolakan hanya
        diizinkan untuk alasan <em>spam</em>, <em>kata kasar</em>,{" "}
        <em>memuat data pribadi</em>, atau <em>tidak relevan</em>. Rating rendah
        bukan alasan penolakan. Semua aksi tercatat di log audit.
      </div>

      {/* Filter bar */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, perusahaan, isi..."
            className="pl-9"
            aria-label="Cari ulasan"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter status ulasan"
          className="h-10 rounded-lg border border-border bg-background px-3 text-sm"
        >
          <option value="all">Semua Status</option>
          <option value="pending">Menunggu</option>
          <option value="approved">Disetujui (Tayang)</option>
          <option value="rejected">Ditolak</option>
          <option value="hidden">Disembunyikan</option>
        </select>

        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          aria-label="Filter rating"
          className="h-10 rounded-lg border border-border bg-background px-3 text-sm"
        >
          <option value="all">Semua Rating</option>
          <option value="5">5 Bintang</option>
          <option value="4">4 Bintang</option>
          <option value="3">3 Bintang</option>
          <option value="2">2 Bintang</option>
          <option value="1">1 Bintang</option>
        </select>

        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          aria-label="Filter jenis layanan"
          className="h-10 rounded-lg border border-border bg-background px-3 text-sm"
        >
          <option value="all">Semua Layanan</option>
          {SERVICE_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {REVIEW_SERVICE_LABELS[opt].id}
            </option>
          ))}
        </select>
      </div>

      {/* Daftar ulasan */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-10 text-center text-sm text-muted-foreground">
          Belum ada ulasan yang cocok dengan filter saat ini.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((rev) => (
            <div
              key={rev.id}
              className="rounded-xl border border-border bg-surface p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-foreground">
                      {rev.displayName}
                    </span>
                    {rev.authorRole || rev.company ? (
                      <span className="text-xs text-muted-foreground">
                        ({[rev.authorRole, rev.company].filter(Boolean).join(", ")})
                      </span>
                    ) : null}
                    <Badge
                      variant={
                        rev.status === "approved"
                          ? "success"
                          : rev.status === "pending"
                            ? "warning"
                            : "outline"
                      }
                    >
                      {rev.status === "approved"
                        ? "Tayang"
                        : rev.status === "pending"
                          ? "Menunggu"
                          : rev.status === "rejected"
                            ? "Ditolak"
                            : "Disembunyikan"}
                    </Badge>
                    {rev.isFeatured ? (
                      <Badge variant="default">Sorotan Beranda</Badge>
                    ) : null}
                    {rev.isVerified ? (
                      <Badge variant="outline">
                        <BadgeCheck className="mr-1 h-3 w-3" aria-hidden="true" />
                        Terverifikasi
                      </Badge>
                    ) : null}
                    {rev.isDemo ? (
                      <Badge variant="outline">Contoh</Badge>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-0.5 font-semibold text-foreground">
                      <Star
                        className="h-3.5 w-3.5 fill-[#FFB000] text-[#FFB000]"
                        aria-hidden="true"
                      />
                      {rev.rating}/5
                    </span>
                    <span>·</span>
                    <span>
                      {REVIEW_SERVICE_LABELS[rev.serviceType]?.id ??
                        rev.serviceType}
                    </span>
                    <span>·</span>
                    <span>
                      {new Date(rev.createdAt).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Isi ulasan (read-only) */}
              <p className="rounded-lg bg-surface-muted p-3.5 text-sm leading-relaxed text-foreground">
                &ldquo;{rev.content}&rdquo;
              </p>

              {rev.status === "rejected" && rev.rejectionReason ? (
                <p className="text-xs text-red-700">
                  <strong>Alasan tolak:</strong>{" "}
                  {REVIEW_REJECTION_LABELS[rev.rejectionReason]?.id ??
                    rev.rejectionReason}
                </p>
              ) : null}

              {rev.adminReply ? (
                <div className="rounded-lg border border-border bg-background p-3 text-xs">
                  <p className="font-semibold text-primary">Balasan Admin:</p>
                  <p className="mt-1 text-foreground">{rev.adminReply}</p>
                </div>
              ) : null}

              {/* Tombol aksi moderasi */}
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                {rev.status !== "approved" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={isPending}
                    onClick={() =>
                      runModeration({ reviewId: rev.id, action: "approve" })
                    }
                  >
                    <Check className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    Setujui
                  </Button>
                ) : null}

                {rev.status === "approved" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={rev.isFeatured ? "outline" : "primary"}
                    disabled={isPending}
                    onClick={() =>
                      runModeration({
                        reviewId: rev.id,
                        action: "feature",
                        isFeatured: !rev.isFeatured,
                      })
                    }
                  >
                    <Sparkles className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    {rev.isFeatured ? "Lepas Sorotan" : "Sorot ke Beranda"}
                  </Button>
                ) : null}

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => {
                    setReplyingId(replyingId === rev.id ? null : rev.id);
                    setReplyText(rev.adminReply ?? "");
                    setRejectingId(null);
                  }}
                >
                  <MessageSquareReply
                    className="mr-1 h-3.5 w-3.5"
                    aria-hidden="true"
                  />
                  {rev.adminReply ? "Ubah Balasan" : "Balas"}
                </Button>

                {rev.status !== "rejected" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => {
                      setRejectingId(rejectingId === rev.id ? null : rev.id);
                      setReplyingId(null);
                    }}
                  >
                    <XCircle className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    Tolak
                  </Button>
                ) : null}

                {rev.status !== "hidden" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={isPending}
                    onClick={() =>
                      runModeration({ reviewId: rev.id, action: "hide" })
                    }
                  >
                    <EyeOff className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    Sembunyikan
                  </Button>
                ) : null}
              </div>

              {/* Panel alasan tolak */}
              {rejectingId === rev.id ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50/60 p-3">
                  <select
                    value={rejectReason}
                    onChange={(e) =>
                      setRejectReason(e.target.value as ReviewRejectionReason)
                    }
                    aria-label="Pilih alasan penolakan"
                    className="h-9 rounded-lg border border-border bg-white px-2.5 text-xs"
                  >
                    {REJECTION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {REVIEW_REJECTION_LABELS[opt].id}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={isPending}
                    onClick={() =>
                      runModeration({
                        reviewId: rev.id,
                        action: "reject",
                        rejectionReason: rejectReason,
                      })
                    }
                  >
                    Konfirmasi Tolak
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setRejectingId(null)}
                  >
                    Batal
                  </Button>
                </div>
              ) : null}

              {/* Panel balasan admin */}
              {replyingId === rev.id ? (
                <div className="space-y-2 rounded-lg border border-border bg-surface-muted p-3">
                  <Textarea
                    rows={3}
                    maxLength={600}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Tulis balasan resmi dari Via Computama (maks. 600 karakter)..."
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={isPending || !replyText.trim()}
                      onClick={() =>
                        runModeration({
                          reviewId: rev.id,
                          action: "reply",
                          adminReply: replyText,
                        })
                      }
                    >
                      Simpan Balasan
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setReplyingId(null)}
                    >
                      Batal
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
