import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Star } from "lucide-react";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { OrderDetailView } from "@/features/orders/components/order-detail-view";
import { getUserOrderDetail } from "@/features/orders/queries";
import { Link } from "@/lib/i18n/navigation";

type PageProps = { params: Promise<{ id: string }> };

export const metadata: Metadata = {
  title: "Detail Pesanan",
};

export default async function AccountOrderDetailPage({ params }: PageProps) {
  const { user } = await getCurrentUserProfile();
  const { id } = await params;

  if (!user) {
    redirect(`/login?next=/akun/pesanan/${id}`);
  }

  const order = await getUserOrderDetail(id);
  if (!order) {
    notFound();
  }

  return (
    <section className="vcom-container py-10 md:py-14">
      <div className="mx-auto max-w-4xl space-y-6">
        <OrderDetailView order={order} />
        {order.status === "delivered" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#E2E8F0] bg-[#F5F8FD] p-5">
            <div>
              <p className="text-sm font-bold text-[#0B1220]">
                Pesanan sudah selesai — bagikan pengalaman Anda
              </p>
              <p className="text-xs text-[#56657A]">
                Ulasan Anda dari pesanan ini akan mendapat lencana Terverifikasi.
              </p>
            </div>
            <Link
              href={`/ulasan?service=pembelian&order=${order.id}#tulis-ulasan`}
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
