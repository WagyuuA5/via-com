import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { AddressManager } from "@/features/orders/components/address-manager";
import {
  getActiveDeliveryZones,
  getUserAddresses,
} from "@/features/orders/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("orders");
  return { title: t("addressesTitle") };
}

export default async function AccountAddressesPage() {
  const { user } = await getCurrentUserProfile();
  if (!user) {
    redirect("/login?next=/akun/alamat");
  }

  const t = await getTranslations("orders");
  const [addresses, zones] = await Promise.all([
    getUserAddresses(),
    getActiveDeliveryZones(),
  ]);

  return (
    <section className="vcom-container py-10 md:py-14">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-1.5">
          <h1 className="vcom-h2 font-bold text-foreground">
            {t("addressesTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("addressesSubtitle")}
          </p>
        </header>
        <AddressManager addresses={addresses} zones={zones} />
      </div>
    </section>
  );
}
