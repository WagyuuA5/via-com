"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  CheckCircle2,
  Edit3,
  Loader2,
  LogIn,
  Star,
  Trash2,
} from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import {
  deleteOwnReviewAction,
  submitReviewAction,
  updateOwnReviewAction,
} from "../actions";
import {
  REVIEW_REJECTION_LABELS,
  REVIEW_SERVICE_LABELS,
  type OwnReview,
  type ReviewServiceType,
} from "../types";

type ReviewFormProps = {
  isAuthenticated: boolean;
  defaultDisplayName?: string;
  defaultServiceType?: ReviewServiceType;
  productId?: string | null;
  orderId?: string | null;
  rfqId?: string | null;
  ticketId?: string | null;
  ownReviews: OwnReview[];
  isEn?: boolean;
};

const SERVICE_OPTIONS: ReviewServiceType[] = [
  "sewa",
  "pembelian",
  "servis",
  "garansi",
  "pengantaran",
];

function statusBadgeMeta(status: OwnReview["status"], isEn: boolean) {
  switch (status) {
    case "approved":
      return {
        label: isEn ? "Published" : "Tayang",
        cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "rejected":
      return {
        label: isEn ? "Rejected" : "Ditolak",
        cls: "bg-red-50 text-red-700 border-red-200",
      };
    case "hidden":
      return {
        label: isEn ? "Hidden" : "Disembunyikan",
        cls: "bg-slate-100 text-slate-600 border-slate-200",
      };
    default:
      return {
        label: isEn ? "Pending review" : "Menunggu tinjauan",
        cls: "bg-[#FFF4E5] text-[#9A4D00] border-[#FDE2B8]",
      };
  }
}

export function ReviewFormSection({
  isAuthenticated,
  defaultDisplayName = "",
  defaultServiceType = "sewa",
  productId = null,
  orderId = null,
  rfqId = null,
  ticketId = null,
  ownReviews,
  isEn = false,
}: ReviewFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [rating, setRating] = useState<number>(5);
  const [serviceType, setServiceType] =
    useState<ReviewServiceType>(defaultServiceType);
  const [content, setContent] = useState("");
  const [displayName, setDisplayName] = useState(defaultDisplayName);
  const [authorRole, setAuthorRole] = useState("");
  const [company, setCompany] = useState("");
  const [consent, setConsent] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  function startEdit(r: OwnReview) {
    setEditingId(r.id);
    setRating(r.rating);
    setServiceType(r.serviceType);
    setContent(r.content);
    setDisplayName(r.displayName);
    setAuthorRole(r.authorRole ?? "");
    setCompany(r.company ?? "");
    setConsent(true);
    setFeedback(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setRating(5);
    setServiceType(defaultServiceType);
    setContent("");
    setDisplayName(defaultDisplayName);
    setAuthorRole("");
    setCompany("");
    setConsent(false);
    setFeedback(null);
  }

  function handleStarKeyDown(e: React.KeyboardEvent, value: number) {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      setRating(Math.min(5, value + 1));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      setRating(Math.max(1, value - 1));
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      if (editingId) {
        const res = await updateOwnReviewAction({
          reviewId: editingId,
          rating,
          content,
          displayName,
          authorRole: authorRole || null,
          company: company || null,
        });
        if (!res.ok) {
          setFeedback({ type: "err", text: res.error });
          return;
        }
        setFeedback({ type: "ok", text: res.message });
        setEditingId(null);
        setContent("");
        router.refresh();
      } else {
        const res = await submitReviewAction({
          serviceType,
          rating,
          content,
          displayName,
          authorRole: authorRole || null,
          company: company || null,
          consent,
          productId,
          orderId,
          rfqId,
          ticketId,
        });
        if (!res.ok) {
          setFeedback({ type: "err", text: res.error });
          return;
        }
        setFeedback({ type: "ok", text: res.message });
        setContent("");
        setConsent(false);
        router.refresh();
      }
    });
  }

  function handleDelete(reviewId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteOwnReviewAction({ reviewId });
      if (!res.ok) {
        setFeedback({ type: "err", text: res.error });
        return;
      }
      if (editingId === reviewId) cancelEdit();
      setFeedback({ type: "ok", text: res.message });
      router.refresh();
    });
  }

  const trimmedLen = content.trim().length;

  return (
    <div id="tulis-ulasan" className="space-y-8 scroll-mt-24">
      <div className="rounded-[10px] border border-[#E2E8F0] bg-white p-6 shadow-[0_2px_12px_rgba(17,24,39,0.08)]">
        <div className="mb-6">
          <h2 className="text-[24px] font-bold text-[#0B1220]">
            {editingId
              ? isEn
                ? "Edit Your Review"
                : "Edit Ulasan Anda"
              : isEn
                ? "Write a Review"
                : "Tulis Ulasan"}
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            {isEn
              ? "Share your honest experience with Via Computama. Reviews are published after admin verification."
              : "Bagikan pengalaman nyata Anda bersama Via Computama. Ulasan akan ditinjau admin sebelum tayang."}
          </p>
        </div>

        {!isAuthenticated ? (
          <div className="flex flex-col items-start justify-between gap-4 rounded-[10px] border border-[#E2E8F0] bg-[#F5F8FD] p-5 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#0B1220]">
                {isEn
                  ? "Sign in to submit a review"
                  : "Masuk untuk mengirim ulasan"}
              </p>
              <p className="text-xs text-[#56657A]">
                {isEn
                  ? "Account sign-in ensures genuine customer reviews and enables Verified badges for completed orders."
                  : "Masuk ke akun memastikan keaslian ulasan pelanggan dan memberi lencana Terverifikasi untuk transaksi selesai."}
              </p>
            </div>
            <Link
              href="/login?next=/ulasan#tulis-ulasan"
              className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#061B45] px-5 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(10,61,145,0.22)] transition-transform hover:-translate-y-0.5 hover:bg-[#0A3D91]"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? "Sign In" : "Masuk"}</span>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {feedback ? (
              <div
                role="status"
                className={
                  feedback.type === "ok"
                    ? "flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800"
                    : "rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
                }
              >
                {feedback.type === "ok" ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                ) : null}
                <span>{feedback.text}</span>
              </div>
            ) : null}

            {/* Rating bintang (aksesibel keyboard) */}
            <div className="space-y-2">
              <span className="block text-[14px] font-semibold text-[#495057]">
                {isEn ? "Rating" : "Penilaian"}{" "}
                <span className="text-[#dc3545]">*</span>
              </span>
              <div
                role="radiogroup"
                aria-label={isEn ? "Star rating" : "Rating bintang"}
                className="inline-flex items-center gap-1.5"
              >
                {[1, 2, 3, 4, 5].map((star) => {
                  const selected = star <= rating;
                  return (
                    <button
                      key={star}
                      type="button"
                      role="radio"
                      aria-checked={rating === star}
                      aria-label={`${star} ${isEn ? "stars" : "bintang"}`}
                      onClick={() => setRating(star)}
                      onKeyDown={(e) => handleStarKeyDown(e, star)}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white transition-colors hover:border-[#0A3D91] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0A3D91]/20 cursor-pointer"
                    >
                      <Star
                        className={
                          selected
                            ? "h-5 w-5 fill-[#FFB000] text-[#FFB000]"
                            : "h-5 w-5 fill-none text-[#94A3B8]"
                        }
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
                <span className="ml-2 text-sm font-semibold text-[#0B1220]">
                  {rating} / 5
                </span>
              </div>
            </div>

            {/* Baris 1: Jenis layanan & Nama tampil */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="rev-service"
                  className="block text-[14px] font-semibold text-[#495057]"
                >
                  {isEn ? "Service Type" : "Jenis Layanan"}{" "}
                  <span className="text-[#dc3545]">*</span>
                </label>
                <select
                  id="rev-service"
                  disabled={Boolean(editingId)}
                  value={serviceType}
                  onChange={(e) =>
                    setServiceType(e.target.value as ReviewServiceType)
                  }
                  className="h-10 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1220] focus:border-[#0A3D91] focus:outline-none focus:ring-4 focus:ring-[#0A3D91]/18 disabled:bg-[#F5F8FD]"
                >
                  {SERVICE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {REVIEW_SERVICE_LABELS[opt][isEn ? "en" : "id"]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="rev-name"
                  className="block text-[14px] font-semibold text-[#495057]"
                >
                  {isEn ? "Display Name" : "Nama Tampil"}{" "}
                  <span className="text-[#dc3545]">*</span>
                </label>
                <input
                  id="rev-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={isEn ? "Your name" : "Nama Anda"}
                  className="h-10 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1220] focus:border-[#0A3D91] focus:outline-none focus:ring-4 focus:ring-[#0A3D91]/18"
                />
              </div>
            </div>

            {/* Baris 2: Jabatan & Perusahaan (opsional) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="rev-role"
                  className="block text-[14px] font-semibold text-[#495057]"
                >
                  {isEn ? "Job Title (optional)" : "Jabatan (opsional)"}
                </label>
                <input
                  id="rev-role"
                  type="text"
                  maxLength={100}
                  value={authorRole}
                  onChange={(e) => setAuthorRole(e.target.value)}
                  placeholder={isEn ? "e.g., IT Manager" : "Mis. IT Manager"}
                  className="h-10 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1220] focus:border-[#0A3D91] focus:outline-none focus:ring-4 focus:ring-[#0A3D91]/18"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="rev-company"
                  className="block text-[14px] font-semibold text-[#495057]"
                >
                  {isEn ? "Company (optional)" : "Perusahaan (opsional)"}
                </label>
                <input
                  id="rev-company"
                  type="text"
                  maxLength={120}
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder={
                    isEn ? "Company / Organization" : "Nama perusahaan / instansi"
                  }
                  className="h-10 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1220] focus:border-[#0A3D91] focus:outline-none focus:ring-4 focus:ring-[#0A3D91]/18"
                />
              </div>
            </div>

            {/* Isi ulasan */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="rev-content"
                  className="block text-[14px] font-semibold text-[#495057]"
                >
                  {isEn ? "Your Review" : "Isi Ulasan"}{" "}
                  <span className="text-[#dc3545]">*</span>
                </label>
                <span
                  className={`text-xs ${
                    trimmedLen < 20 || trimmedLen > 600
                      ? "text-[#64748B]"
                      : "text-emerald-700"
                  }`}
                >
                  {trimmedLen} / 600 ({isEn ? "min 20" : "min. 20"})
                </span>
              </div>
              <textarea
                id="rev-content"
                required
                minLength={20}
                maxLength={600}
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={
                  isEn
                    ? "Tell us about the device condition, delivery speed, or service quality..."
                    : "Ceritakan kondisi perangkat, kecepatan pengantaran, atau pelayanan tim kami..."
                }
                className="min-h-[112px] w-full rounded-[8px] border border-[#E2E8F0] bg-white p-3 text-sm text-[#0B1220] focus:border-[#0A3D91] focus:outline-none focus:ring-4 focus:ring-[#0A3D91]/18"
              />
            </div>

            {/* Persetujuan publikasi */}
            {!editingId ? (
              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[#475569]">
                <input
                  type="checkbox"
                  required
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#E2E8F0] accent-[#0A3D91]"
                />
                <span>
                  {isEn
                    ? "I agree to publish this review along with my display name on Via Computama website."
                    : "Saya menyetujui ulasan ini beserta nama tampil dipublikasikan di situs Via Computama."}{" "}
                  <span className="text-[#dc3545]">*</span>
                </span>
              </label>
            ) : (
              <p className="text-xs text-[#64748B]">
                {isEn
                  ? "Note: Edited reviews will return to Pending status for admin verification."
                  : "Catatan: Ulasan yang diedit akan kembali berstatus Menunggu untuk ditinjau ulang admin."}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex h-10 min-w-[180px] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#061B45] px-6 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(10,61,145,0.22)] transition-transform hover:-translate-y-0.5 hover:bg-[#0A3D91] disabled:opacity-60 cursor-pointer"
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>
                  {editingId
                    ? isEn
                      ? "Save Changes"
                      : "Simpan Perubahan"
                    : isEn
                      ? "Submit Review"
                      : "Kirim Ulasan"}
                </span>
              </button>
              {editingId ? (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="inline-flex h-10 items-center justify-center rounded-full border border-[#E2E8F0] px-5 text-sm font-medium text-[#475569] hover:bg-[#F5F8FD] cursor-pointer"
                >
                  {isEn ? "Cancel" : "Batal"}
                </button>
              ) : null}
            </div>
          </form>
        )}
      </div>

      {/* Daftar ulasan milik pelanggan sendiri (status, alasan tolak, edit/hapus) */}
      {isAuthenticated && ownReviews.length > 0 ? (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-[#0B1220]">
            {isEn ? "Your Submitted Reviews" : "Ulasan Anda"}
          </h3>
          <div className="space-y-3">
            {ownReviews.map((rev) => {
              const badge = statusBadgeMeta(rev.status, isEn);
              const reasonText = rev.rejectionReason
                ? REVIEW_REJECTION_LABELS[rev.rejectionReason]?.[
                    isEn ? "en" : "id"
                  ]
                : null;
              return (
                <div
                  key={rev.id}
                  className="rounded-[10px] border border-[#E2E8F0] bg-white p-5 shadow-[0_2px_12px_rgba(17,24,39,0.06)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      {rev.isVerified ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4E5] px-2 py-0.5 text-xs font-semibold text-[#9A4D00]">
                          <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                          <span>{isEn ? "Verified" : "Terverifikasi"}</span>
                        </span>
                      ) : null}
                      <span className="text-xs text-[#64748B]">
                        {rev.rating}/5 ·{" "}
                        {REVIEW_SERVICE_LABELS[rev.serviceType]?.[
                          isEn ? "en" : "id"
                        ] ?? rev.serviceType}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(rev)}
                        disabled={isPending}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-medium text-[#0A3D91] hover:bg-[#F5F8FD] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEn ? "Edit" : "Edit"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(rev.id)}
                        disabled={isPending}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEn ? "Delete" : "Hapus"}</span>
                      </button>
                    </div>
                  </div>

                  <p className="mt-3 text-sm italic text-[#475569]">
                    &ldquo;{rev.content}&rdquo;
                  </p>

                  {rev.status === "rejected" && reasonText ? (
                    <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                      <strong>
                        {isEn ? "Rejection reason:" : "Alasan penolakan:"}
                      </strong>{" "}
                      {reasonText}
                    </p>
                  ) : null}

                  {rev.adminReply ? (
                    <div className="mt-3 rounded-lg border border-[#E2E8F0] bg-[#F5F8FD] px-3 py-2 text-xs text-[#475569]">
                      <span className="font-semibold text-[#0A3D91]">
                        {isEn ? "Admin reply:" : "Balasan admin:"}
                      </span>{" "}
                      {rev.adminReply}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
