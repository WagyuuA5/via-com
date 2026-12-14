import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ClientMessagesProvider } from "@/components/providers/client-messages-provider";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { RfqWizardLoader } from "@/features/rfq/components/rfq-wizard-loader";
import {
  getDeliveryCitiesForRfq,
  getRentableProductsForRfq,
} from "@/features/rfq/queries";
import { getPublicSiteSettings } from "@/lib/public-settings";

type PenawaranPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("rfq");
  return {
    title: t("pageTitle"),
    description: t("pageSubtitle"),
  };
}

export default async function PenawaranPage({
  searchParams,
}: PenawaranPageProps) {
  const t = await getTranslations("rfq");
  const params = await searchParams;
  const initialProductSlug = Array.isArray(params.produk)
    ? params.produk[0]
    : params.produk;

  const [products, cities, { user, profile }, settings] = await Promise.all([
    getRentableProductsForRfq(),
    getDeliveryCitiesForRfq(),
    getCurrentUserProfile(),
    getPublicSiteSettings(),
  ]);

  return (
    <section className="vcom-container py-10 md:py-14">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-2">
          <h1 className="vcom-h1 font-bold text-foreground">
            {t("pageTitle")}
          </h1>
          <p className="vcom-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t("pageSubtitle")}
          </p>
        </header>

        <ClientMessagesProvider namespaces={["rfq", "delivery"]}>
          <RfqWizardLoader
            products={products}
            cities={cities}
            initialProductSlug={initialProductSlug}
            isAuthenticated={Boolean(user)}
            whatsappNumber={settings.whatsappNumber}
            prefill={
              user
                ? {
                    companyName: profile?.company_name,
                    contactName: profile?.full_name,
                    contactEmail: user.email,
                    contactPhone: profile?.phone,
                  }
                : undefined
            }
          />
        </ClientMessagesProvider>
      </div>
    </section>
  );
}
