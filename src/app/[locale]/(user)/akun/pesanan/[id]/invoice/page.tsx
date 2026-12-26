import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { InvoiceView } from "@/features/orders/components/invoice-view";
import { getUserOrderDetail } from "@/features/orders/queries";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { SITE_CONFIG } from "@/lib/site-config";
import { createClient } from "@/lib/supabase/server";

type PageProps = { params: Promise<{ id: string }> };

export const metadata: Metadata = {
  title: "Invoice Pesanan",
};

export default async function AccountOrderInvoicePage({ params }: PageProps) {
  const { user } = await getCurrentUserProfile();
  const { id } = await params;

  if (!user) {
    redirect(`/login?next=/akun/pesanan/${id}/invoice`);
  }

  const supabase = await createClient();
  const [order, settings, commRes] = await Promise.all([
    getUserOrderDetail(id),
    getPublicSiteSettings(),
    supabase.rpc("get_commerce_public"),
  ]);
  if (!order) {
    notFound();
  }

  const comm = (commRes.data ?? {}) as {
    invoice_seller?: {
      legalName?: string;
      npwp?: string | null;
      address?: string;
      email?: string;
      phone?: string;
    };
  };

  return (
    <section className="vcom-container py-8 md:py-12 print:p-0">
      <InvoiceView
        order={order}
        seller={{
          legalName: comm.invoice_seller?.legalName || settings.companyLegalName,
          npwp: comm.invoice_seller?.npwp ?? SITE_CONFIG.invoiceSeller.npwp,
          address: comm.invoice_seller?.address || settings.officeAddress,
          email: comm.invoice_seller?.email || settings.email,
          phone: comm.invoice_seller?.phone || settings.phoneDisplay,
        }}
      />
    </section>
  );
}
