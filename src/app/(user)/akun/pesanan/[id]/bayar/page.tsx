import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { PaymentInstructionsView } from "@/features/orders/components/payment-instructions-view";
import { getUserOrderDetail } from "@/features/orders/queries";

type PageProps = { params: Promise<{ id: string }> };

export const metadata: Metadata = {
  title: "Instruksi Pembayaran",
};

export default async function AccountOrderPayPage({ params }: PageProps) {
  const { user } = await getCurrentUserProfile();
  const { id } = await params;

  if (!user) {
    redirect(`/login?next=/akun/pesanan/${id}/bayar`);
  }

  const order = await getUserOrderDetail(id);
  if (!order) {
    notFound();
  }

  return (
    <section className="vcom-container py-10 md:py-14">
      <div className="mx-auto max-w-3xl">
        <PaymentInstructionsView order={order} />
      </div>
    </section>
  );
}
