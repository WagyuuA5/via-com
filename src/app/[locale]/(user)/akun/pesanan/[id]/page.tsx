import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { OrderDetailView } from "@/features/orders/components/order-detail-view";
import { getUserOrderDetail } from "@/features/orders/queries";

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
      </div>
    </section>
  );
}
