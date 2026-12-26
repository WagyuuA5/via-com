import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { RfqQuotePrintView } from "@/features/admin/components/rfq-quote-print";
import type { AdminRfqQuoteSnapshot } from "@/features/admin/types";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { getUserRfqDetail } from "@/features/rfq/queries";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { SITE_CONFIG } from "@/lib/site-config";
import { createClient } from "@/lib/supabase/server";

type PageProps = { params: Promise<{ id: string }> };

export const metadata: Metadata = {
  title: "Cetak Penawaran Sewa",
};

export default async function AccountRfqQuotePrintPage({ params }: PageProps) {
  const { user } = await getCurrentUserProfile();
  const { id } = await params;

  if (!user) {
    redirect(`/login?next=/akun/penawaran/${id}/penawaran`);
  }

  const [rfq, publicSettings] = await Promise.all([
    getUserRfqDetail(id),
    getPublicSiteSettings(),
  ]);

  if (
    !rfq ||
    rfq.quotedTotal === null ||
    !["quoted", "negotiating", "accepted", "rejected", "expired"].includes(
      rfq.status
    )
  ) {
    notFound();
  }

  const supabase = await createClient();
  const [{ data: commData }, { data: snapRow }, { data: rfqMeta }] =
    await Promise.all([
      supabase.rpc("get_commerce_public"),
      supabase
        .from("rfq_events")
        .select("metadata")
        .eq("rfq_id", rfq.id)
        .eq("to_status", "quoted")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<{ metadata: AdminRfqQuoteSnapshot | null }>(),
      supabase
        .from("rfq")
        .select("quote_version")
        .eq("id", rfq.id)
        .maybeSingle<{ quote_version: number }>(),
    ]);

  const comm = (commData ?? {}) as {
    invoice_seller?: {
      legalName?: string;
      npwp?: string | null;
      address?: string;
      email?: string;
      phone?: string;
    };
    prices_include_tax?: boolean | null;
  };

  const seller = {
    legalName: comm.invoice_seller?.legalName || publicSettings.companyLegalName,
    npwp: comm.invoice_seller?.npwp ?? SITE_CONFIG.invoiceSeller.npwp,
    address: comm.invoice_seller?.address || publicSettings.officeAddress,
    email: comm.invoice_seller?.email || publicSettings.email,
    phone: comm.invoice_seller?.phone || publicSettings.phoneDisplay,
  };

  return (
    <section className="vcom-container py-8 md:py-12 print:p-0">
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
          quoteVersion: rfqMeta?.quote_version ?? 1,
          quoteValidUntil: rfq.quoteValidUntil,
          quotedTotal: rfq.quotedTotal,
          snapshot: snapRow?.metadata ?? null,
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
        backHref={`/akun/penawaran/${rfq.id}`}
        backLabel="Kembali ke Detail Penawaran"
        pricesIncludeTax={
          typeof comm.prices_include_tax === "boolean"
            ? comm.prices_include_tax
            : null
        }
      />
    </section>
  );
}
