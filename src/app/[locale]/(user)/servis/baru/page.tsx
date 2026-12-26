import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { getActiveDeliveryZonesGeo } from "@/features/delivery/queries";
import { getUserAddresses } from "@/features/orders/queries";
import { ServiceWizard } from "@/features/service/components/service-wizard";
import { getAcceptedUserRfqs } from "@/features/service/queries";
import { getUserWarranties } from "@/features/warranty/queries";

export default async function ServisBaruPage({
  searchParams,
}: {
  searchParams: Promise<{ warrantyId?: string; serial?: string }>;
}) {
  const [{ user, profile }, params] = await Promise.all([
    getCurrentUserProfile(),
    searchParams,
  ]);

  if (!user) {
    redirect("/login?next=/servis/baru");
  }

  const [t, warranties, acceptedRfqs, addresses, zones] = await Promise.all([
    getTranslations("service"),
    getUserWarranties(),
    getAcceptedUserRfqs(),
    getUserAddresses(),
    getActiveDeliveryZonesGeo(),
  ]);

  return (
    <div className="vcom-container max-w-3xl py-8 sm:py-10 space-y-6">
      <div className="space-y-2">
        <Button variant="ghost" size="sm" asChild className="-ml-3">
          <Link href="/akun/servis">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t("backToList")}</span>
          </Link>
        </Button>
        <h1 className="vcom-h2 font-bold text-foreground">
          {t("wizardTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("wizardSubtitle")}</p>
      </div>

      <ServiceWizard
        warranties={warranties}
        acceptedRfqs={acceptedRfqs}
        addresses={addresses}
        zones={zones}
        defaultContactName={profile?.full_name ?? ""}
        defaultContactPhone={profile?.phone ?? ""}
        prefillWarrantyId={params.warrantyId}
        prefillSerial={params.serial}
      />
    </div>
  );
}
