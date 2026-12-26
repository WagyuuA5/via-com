import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PrivacyRequestsView } from "@/features/account/components/privacy-requests-view";
import { getUserPrivacyRequests } from "@/features/account/queries";
import { Link } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Privasi & Data Pribadi",
  robots: { index: false, follow: false },
};

export default async function AkunPrivasiPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login?next=/akun/privasi");
  }

  const requests = await getUserPrivacyRequests();

  return (
    <div className="vcom-container max-w-3xl py-8 sm:py-10 space-y-6">
      <div className="space-y-2">
        <Button variant="ghost" size="sm" asChild className="-ml-3">
          <Link href="/akun">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Akun</span>
          </Link>
        </Button>
        <h1 className="vcom-h2 font-bold text-foreground">
          Privasi & Data Pribadi
        </h1>
        <p className="text-sm text-muted-foreground">
          Ajukan permintaan ekspor salinan data atau penghapusan data pribadi
          Anda.
        </p>
      </div>

      <PrivacyRequestsView requests={requests} />
    </div>
  );
}
