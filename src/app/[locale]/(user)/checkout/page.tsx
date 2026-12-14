import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ClientMessagesProvider } from "@/components/providers/client-messages-provider";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { CheckoutClient } from "@/features/orders/components/checkout-client";
import {
  getActiveDeliveryZones,
  getUserAddresses,
} from "@/features/orders/queries";
import { getPublicSiteSettings } from "@/lib/public-settings";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("orders");
  return { title: t("checkoutTitle") };
}

export default async function CheckoutPage() {
  const { user } = await getCurrentUserProfile();
  if (!user) {
    redirect("/login?next=/checkout");
  }

  const t = await getTranslations("orders");
  const [addresses, zones, settings] = await Promise.all([
    getUserAddresses(),
    getActiveDeliveryZones(),
    getPublicSiteSettings(),
  ]);

  return (
    <section className="vcom-container py-10 md:py-14">
      <header className="mb-8 space-y-1.5">
        <h1 className="vcom-h1 font-bold text-foreground">
          {t("checkoutTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("checkoutSubtitle")}</p>
      </header>
      <ClientMessagesProvider namespaces={["orders", "delivery"]}>
        <CheckoutClient
          addresses={addresses}
          zones={zones}
          whatsappNumber={settings.whatsappNumber}
        />
      </ClientMessagesProvider>
    </section>
  );
}
