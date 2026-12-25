import { BadgeCheck, Quote, Star } from "lucide-react";
import { REVIEW_SERVICE_LABELS, type PublicReview } from "../types";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first) return "VC";
  if (parts.length === 1 || !last) return first.slice(0, 2).toUpperCase();
  return `${first[0] ?? "V"}${last[0] ?? "C"}`.toUpperCase();
}

type ReviewCardProps = {
  review: PublicReview;
  isEn?: boolean;
  showServiceTag?: boolean;
};

/**
 * Kartu ulasan pelanggan sesuai docs/DESIGN_SPEC.md Bagian 5:
 * - min-height 300 px, padding 24 px, border 1 px #E2E8F0, radius 10 px, bayangan kartu
 * - Bintang 15 px kiri atas (#FFB000, kosong garis tepi), tanda kutip #0A3D91 36 px kanan atas
 * - Teks miring 15 px diapit tanda petik, ruang fleksibel, garis pemisah 1 px
 * - Inisial bulat 46 px, nama 15 px bobot 700, "jabatan, perusahaan" 13 px muted
 */
export function ReviewCard({
  review,
  isEn = false,
  showServiceTag = false,
}: ReviewCardProps) {
  const roleCompany = [review.authorRole, review.company]
    .filter(Boolean)
    .join(", ");
  const serviceLabel =
    REVIEW_SERVICE_LABELS[review.serviceType]?.[isEn ? "en" : "id"] ??
    review.serviceType;

  return (
    <article className="flex min-h-[300px] h-full flex-col rounded-[10px] border border-[#E2E8F0] bg-white p-6 shadow-[0_2px_12px_rgba(17,24,39,0.08)]">
      {/* Baris atas: bintang 15 px kiri atas + tanda kutip 36 px primary kanan atas */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div
            className="flex items-center gap-1"
            aria-label={`${review.rating} / 5`}
          >
            {Array.from({ length: 5 }).map((_, idx) => {
              const filled = idx < review.rating;
              return (
                <Star
                  key={idx}
                  className={
                    filled
                      ? "h-[15px] w-[15px] fill-[#FFB000] text-[#FFB000]"
                      : "h-[15px] w-[15px] fill-none text-[#94A3B8]"
                  }
                  aria-hidden="true"
                />
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {review.isVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4E5] px-2 py-0.5 text-[11px] font-semibold text-[#9A4D00]">
                <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                <span>{isEn ? "Verified" : "Terverifikasi"}</span>
              </span>
            ) : null}
            {showServiceTag ? (
              <span className="inline-flex items-center rounded-full bg-[#F5F8FD] px-2 py-0.5 text-[11px] font-medium text-[#0A3D91]">
                {serviceLabel}
              </span>
            ) : null}
            {review.isDemo ? (
              <span className="inline-flex items-center rounded-full border border-[#E2E8F0] px-2 py-0.5 text-[11px] font-medium text-[#64748B]">
                {isEn ? "Sample" : "Contoh"}
              </span>
            ) : null}
          </div>
        </div>

        <Quote
          className="h-9 w-9 shrink-0 text-[#0A3D91]"
          aria-hidden="true"
        />
      </div>

      {/* Isi kutipan: 15 px miring diapit tanda petik */}
      <blockquote className="mt-4 flex-1 text-[15px] italic leading-relaxed text-[#475569]">
        &ldquo;{review.content}&rdquo;
      </blockquote>

      {/* Balasan admin bila ada */}
      {review.adminReply ? (
        <div className="mt-4 rounded-lg border border-[#E2E8F0] bg-[#F5F8FD] px-3.5 py-2.5 text-xs leading-relaxed text-[#475569]">
          <p className="font-semibold text-[#0A3D91]">
            {isEn ? "Via Computama Reply" : "Balasan Via Computama"}
          </p>
          <p className="mt-0.5">{review.adminReply}</p>
        </div>
      ) : null}

      {/* Garis pemisah 1 px + penulis */}
      <div className="mt-5 flex items-center gap-3 border-t border-[#E2E8F0] pt-4">
        <span
          aria-hidden="true"
          className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full bg-[#F5F8FD] text-sm font-bold text-[#0A3D91] ring-1 ring-[#E2E8F0]"
        >
          {getInitials(review.displayName)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold text-[#0B1220]">
            {review.displayName}
          </p>
          {roleCompany ? (
            <p className="truncate text-[13px] text-[#64748B]">{roleCompany}</p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
