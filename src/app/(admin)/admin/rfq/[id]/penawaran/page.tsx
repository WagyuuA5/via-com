import { adminPath } from "@/lib/surface";
import { notFound } from "next/navigation";
import { RfqQuotePrintView } from "@/features/admin/components/rfq-quote-print";
import { requireAdmin } from "@/features/admin/guard";
import {
  getAdminCommerceSettings,
  getAdminRfqDetail,
} from "@/features/admin/queries-9b";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { SITE_CONFIG } from "@/lib/site-config";

type PageProps = { params: Promise<{ id: string }> };

export default async function AdminRfqQuotePrintPage({ params }: PageProps) {
  await requireAdmin();
  const { id } = await params;

  const [rfq, commerce, publicSettings] = await Promise.all([
    getAdminRfqDetail(id),
    getAdminCommerceSettings(),
    getPublicSiteSettings(),
  ]);

  if (!rfq) notFound();

  const latestSnap =
    rfq.events.find((e) => e.toStatus === "quoted" && e.metadata)?.metadata ??
    null;

  const seller = {
    legalName:
      commerce.invoice_seller.legalName || publicSettings.companyLegalName,
    npwp: commerce.invoice_seller.npwp ?? SITE_CONFIG.invoiceSeller.npwp,
    address: commerce.invoice_seller.address || publicSettings.officeAddress,
    email: commerce.invoice_seller.email || publicSettings.email,
    phone: commerce.invoice_seller.phone || publicSettings.phoneDisplay,
  };

  return (
    <RfqQuotePrintView
      quote={{
        rfqNumber: rfq.rfqNumber,
        companyName: rfq.companyName,
        companyNpwp: rfq.companyNpwp,
        contactName: rfq.contactName,
        contactEmail: rfq.contactEmail,
        contactPhone: rfq.contactPhone,
        deliveryAddress: rfq.deliveryAddress,
        city: rfq.city,
        startDate: rfq.startDate,
        durationDays: rfq.durationDays,
        status: rfq.status,
        quoteVersion: rfq.quoteVersion,
        quoteValidUntil: rfq.quoteValidUntil,
        quotedTotal: rfq.quotedTotal,
        snapshot: latestSnap,
        fallbackItems: rfq.items.map((it) => ({
          productName: it.productName,
          quantity: it.quantity,
          unitPriceQuoted: it.unitPriceQuoted ?? 0,
          lineTotal: Math.round(
            (it.unitPriceQuoted ?? 0) * it.quantity * rfq.durationDays
          ),
        })),
        createdAt: rfq.createdAt,
      }}
      seller={seller}
      backHref={adminPath(`/rfq/${rfq.id}`)}
      backLabel="Kembali ke Detail RFQ"
      pricesIncludeTax={commerce.prices_include_tax}
    />
  );
}
