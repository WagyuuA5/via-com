import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { PaymentInstructionsView } from "@/features/orders/components/payment-instructions-view";
import { getUserOrderDetail } from "@/features/orders/queries";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { createClient } from "@/lib/supabase/server";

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

  const supabase = await createClient();
  const [order, settings, payInstrRes] = await Promise.all([
    getUserOrderDetail(id),
    getPublicSiteSettings(),
    supabase.rpc("get_payment_instructions", { p_order_id: id } as never),
  ]);
  if (!order) {
    notFound();
  }

  const payInstr = (payInstrRes.data ?? {}) as {
    bank_accounts?: Array<{ bank: string; number: string; holder: string }>;
  };

  return (
    <section className="vcom-container py-10 md:py-14">
      <div className="mx-auto max-w-3xl">
        <PaymentInstructionsView
          order={order}
          whatsappNumber={settings.whatsappNumber}
          bankAccounts={
            Array.isArray(payInstr.bank_accounts) &&
            payInstr.bank_accounts.length > 0
              ? payInstr.bank_accounts
              : undefined
          }
        />
      </div>
    </section>
  );
}
