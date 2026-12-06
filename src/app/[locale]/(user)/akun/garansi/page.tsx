import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccountWarrantiesView } from "@/features/warranty/components/account-warranties-view";
import { getUserWarranties } from "@/features/warranty/queries";
import { createClient } from "@/lib/supabase/server";

export default async function AkunGaransiPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/akun/garansi");
  }

  const [t, warranties] = await Promise.all([
    getTranslations("warranty"),
    getUserWarranties(),
  ]);

  return (
    <div className="vcom-container py-8 sm:py-10 space-y-6">
      <div className="space-y-2">
        <Button variant="ghost" size="sm" asChild className="-ml-3">
          <Link href="/akun">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Akun</span>
          </Link>
        </Button>
        <h1 className="vcom-h2 font-bold text-foreground">
          {t("accountTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("accountSubtitle")}</p>
      </div>

      <AccountWarrantiesView warranties={warranties} />
    </div>
  );
}
