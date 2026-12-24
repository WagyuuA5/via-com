import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Printer, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { RfqDetailView } from "@/features/rfq/components/rfq-detail-view";
import { getUserRfqDetail } from "@/features/rfq/queries";
import { Link } from "@/lib/i18n/navigation";

type DetailPageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("rfq.account");
  return {
    title: t("detailTitle"),
  };
}

export default async function AccountRfqDetailPage({
  params,
}: DetailPageProps) {
  const { user } = await getCurrentUserProfile();
  const { id } = await params;

  if (!user) {
    redirect(`/login?next=/akun/penawaran/${id}`);
  }

  const rfq = await getUserRfqDetail(id);
  if (!rfq) {
    notFound();
  }

  const canPrintQuote =
    rfq.quotedTotal !== null &&
    ["quoted", "negotiating", "accepted", "rejected", "expired"].includes(
      rfq.status
    );

  return (
    <section className="vcom-container py-10 md:py-14">
      <div className="mx-auto max-w-4xl space-y-4">
        {canPrintQuote ? (
          <div className="flex justify-end">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/akun/penawaran/${rfq.id}/penawaran`}>
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>Lihat & Cetak Penawaran</span>
              </Link>
            </Button>
          </div>
        ) : null}
        <RfqDetailView rfq={rfq} />
        {rfq.status === "accepted" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#E2E8F0] bg-[#F5F8FD] p-5">
            <div>
              <p className="text-sm font-bold text-[#0B1220]">
                Penawaran sewa disetujui — bagikan pengalaman Anda
              </p>
              <p className="text-xs text-[#56657A]">
                Ulasan Anda dari transaksi sewa ini akan mendapat lencana Terverifikasi.
              </p>
            </div>
            <Link
              href={`/ulasan?service=sewa&rfq=${rfq.id}#tulis-ulasan`}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full vcom-cta-gradient px-5 text-sm font-semibold text-[#061B45] shadow-[0_6px_16px_rgba(10,61,145,0.22)]"
            >
              <Star className="h-4 w-4" aria-hidden="true" />
              <span>Tulis Ulasan</span>
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
