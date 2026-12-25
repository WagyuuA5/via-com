import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { MessageSquareHeart, Star } from "lucide-react";
import { ReviewCard } from "@/features/reviews/components/review-card";
import { ReviewFormSection } from "@/features/reviews/components/review-form";
import {
  listApprovedReviews,
  listMyReviews,
} from "@/features/reviews/queries";
import type { ReviewServiceType } from "@/features/reviews/types";
import type { AppLocale } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isEn = locale === "en";
  return {
    title: isEn ? "Customer Reviews" : "Ulasan Pelanggan",
    description: isEn
      ? "Verified customer reviews of Via Computama IT rental, sales, and repair services."
      : "Ulasan asli pelanggan layanan sewa, jual, servis, dan garansi perangkat IT Via Computama.",
    alternates: {
      canonical: "/ulasan",
      languages: {
        id: "/ulasan",
        en: "/en/ulasan",
        "x-default": "/ulasan",
      },
    },
  };
}

const VALID_SERVICES: ReviewServiceType[] = [
  "sewa",
  "pembelian",
  "servis",
  "garansi",
  "pengantaran",
];

function isUuid(v: string | undefined): string | null {
  if (!v) return null;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    v
  )
    ? v
    : null;
}

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{
    service?: string;
    product?: string;
    order?: string;
    rfq?: string;
    ticket?: string;
  }>;
}) {
  const locale = (await getLocale()) as AppLocale;
  const isEn = locale === "en";
  const sp = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let defaultDisplayName = "";
  if (user) {
    const { data: prof } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle();
    defaultDisplayName =
      (prof as { full_name?: string | null } | null)?.full_name ?? "";
  }

  const [approvedReviews, ownReviews] = await Promise.all([
    listApprovedReviews({ limit: 60 }),
    user ? listMyReviews() : Promise.resolve([]),
  ]);

  const defaultService = VALID_SERVICES.includes(
    sp.service as ReviewServiceType
  )
    ? (sp.service as ReviewServiceType)
    : "sewa";

  const avgRating =
    approvedReviews.length > 0
      ? (
          approvedReviews.reduce((acc, r) => acc + r.rating, 0) /
          approvedReviews.length
        ).toFixed(1)
      : null;

  return (
    <div className="bg-white">
      {/* Header halaman seragam (220 px desktop / 160 px HP, gradien header 90°, garis accent-yellow 50x4) */}
      <section
        className="relative flex min-h-[160px] items-center overflow-hidden bg-[#061B45] text-white md:min-h-[220px]"
        style={{
          backgroundImage:
            "linear-gradient(90deg, var(--header-from, #061B45), var(--header-to, #0A3D91))",
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
            backgroundSize: "50px 50px",
          }}
        />
        <div className="vcom-container relative z-10 py-8 text-center">
          <h1 className="text-[28px] font-bold leading-tight text-white md:text-[40px]">
            {isEn ? "Customer Reviews" : "Ulasan Pelanggan"}
          </h1>
          <span
            className="mx-auto mt-3 block h-1 w-[50px] rounded-full bg-[#FF8A00]"
            aria-hidden="true"
          />
          <p className="mx-auto mt-3 max-w-2xl text-sm text-white/80 md:text-[15px]">
            {isEn
              ? "Honest feedback from businesses and customers who trust Via Computama for IT devices and service."
              : "Pengalaman nyata dari pelanggan dan perusahaan yang mempercayakan kebutuhan perangkat IT kepada Via Computama."}
          </p>
        </div>
      </section>

      <div className="vcom-container py-10 md:py-16 space-y-12">
        {/* Ringkasan & CTA cepat */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[10px] border border-[#E2E8F0] bg-[#F5F8FD] p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0A3D91] text-white">
              <MessageSquareHeart className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              {avgRating ? (
                <p className="flex items-center gap-1.5 text-base font-bold text-[#0B1220]">
                  <Star
                    className="h-4 w-4 fill-[#FFB000] text-[#FFB000]"
                    aria-hidden="true"
                  />
                  <span>{avgRating} / 5</span>
                  <span className="text-sm font-normal text-[#56657A]">
                    ({approvedReviews.length}{" "}
                    {isEn ? "published reviews" : "ulasan tayang"})
                  </span>
                </p>
              ) : (
                <p className="text-base font-bold text-[#0B1220]">
                  {isEn
                    ? "Be the first to share a review"
                    : "Jadilah yang pertama menulis ulasan"}
                </p>
              )}
              <p className="text-xs text-[#56657A]">
                {isEn
                  ? "Every review is moderated for authenticity without editing customer ratings or opinions."
                  : "Setiap ulasan diverifikasi tanpa mengubah rating atau pendapat pelanggan."}
              </p>
            </div>
          </div>

          <a
            href="#tulis-ulasan"
            className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-full vcom-cta-gradient px-6 text-sm font-semibold text-[#061B45] shadow-[0_6px_16px_rgba(10,61,145,0.22)] transition-transform hover:-translate-y-0.5"
          >
            {isEn ? "Write a Review" : "Tulis Ulasan"}
          </a>
        </div>

        {/* Grid ulasan tayang */}
        <section aria-labelledby="approved-reviews-heading" className="space-y-6">
          <div className="text-center">
            <h2
              id="approved-reviews-heading"
              className="text-[24px] font-bold text-[#0B1220] md:text-[32px]"
            >
              {isEn ? "What Our Clients Say" : "Testimoni Klien"}
            </h2>
            <span
              className="mx-auto mt-3 block h-1 w-[50px] rounded-full bg-[#0A3D91]"
              aria-hidden="true"
            />
            <p className="mt-4 text-[15px] text-[#64748B]">
              {isEn
                ? "Verified experiences across rental, purchase, repair, and delivery."
                : "Apa kata mereka tentang layanan kami"}
            </p>
          </div>

          {approvedReviews.length === 0 ? (
            <div className="rounded-[10px] border border-dashed border-[#E2E8F0] bg-[#F5F8FD] p-10 text-center">
              <p className="text-base font-semibold text-[#0B1220]">
                {isEn
                  ? "No published reviews yet."
                  : "Belum ada ulasan yang tayang."}
              </p>
              <p className="mt-1 text-sm text-[#56657A]">
                {isEn
                  ? "Have you rented, purchased, or serviced a device with Via Computama? Share your experience below."
                  : "Pernah menyewa, membeli, atau menyervis perangkat di Via Computama? Bagikan pengalaman Anda di bawah ini."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {approvedReviews.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  isEn={isEn}
                  showServiceTag
                />
              ))}
            </div>
          )}
        </section>

        {/* Form Tulis Ulasan & Daftar Ulasan Milik Sendiri */}
        <ReviewFormSection
          isAuthenticated={Boolean(user)}
          defaultDisplayName={defaultDisplayName}
          defaultServiceType={defaultService}
          productId={isUuid(sp.product)}
          orderId={isUuid(sp.order)}
          rfqId={isUuid(sp.rfq)}
          ticketId={isUuid(sp.ticket)}
          ownReviews={ownReviews}
          isEn={isEn}
        />
      </div>
    </div>
  );
}
