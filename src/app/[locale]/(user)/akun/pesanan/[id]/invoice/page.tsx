import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { InvoiceView } from "@/features/orders/components/invoice-view";
import { getUserOrderDetail } from "@/features/orders/queries";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { SITE_CONFIG } from "@/lib/site-config";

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

  const [order, settings] = await Promise.all([
    getUserOrderDetail(id),
    getPublicSiteSettings(),
  ]);
  if (!order) {
    notFound();
  }

  return (
    <section className="vcom-container py-8 md:py-12 print:p-0">
      <InvoiceView
        order={order}
        seller={{
          legalName: settings.companyLegalName,
          npwp: SITE_CONFIG.invoiceSeller.npwp,
          address: settings.officeAddress,
          email: settings.email,
          phone: settings.phoneDisplay,
        }}
      />
    </section>
  );
}
