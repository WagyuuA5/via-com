import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { CheckoutClient } from "@/features/orders/components/checkout-client";
import {
  getActiveDeliveryZones,
  getUserAddresses,
} from "@/features/orders/queries";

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
  const [addresses, zones] = await Promise.all([
    getUserAddresses(),
    getActiveDeliveryZones(),
  ]);

  return (
    <section className="vcom-container py-10 md:py-14">
      <header className="mb-8 space-y-1.5">
        <h1 className="vcom-h1 font-bold text-foreground">
          {t("checkoutTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("checkoutSubtitle")}</p>
      </header>
      <CheckoutClient addresses={addresses} zones={zones} />
    </section>
  );
}
