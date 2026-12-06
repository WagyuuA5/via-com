import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProfileSettingsView } from "@/features/account/components/profile-settings-view";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { Link } from "@/lib/i18n/navigation";

export const metadata: Metadata = {
  title: "Profil & Keamanan Akun",
  robots: { index: false, follow: false },
};

export default async function AkunProfilPage() {
  const { user, profile } = await getCurrentUserProfile();
  if (!user) {
    redirect("/login?next=/akun/profil");
  }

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
          Profil & Keamanan Akun
        </h1>
        <p className="text-sm text-muted-foreground">
          Perbarui informasi profil, kata sandi, alamat email, dan sesi login
          Anda.
        </p>
      </div>

      <ProfileSettingsView
        initialProfile={{
          fullName: profile?.full_name ?? "",
          email: user.email ?? "",
          phone: profile?.phone ?? "",
          companyName: profile?.company_name ?? "",
          jobTitle:
            (profile as unknown as { job_title?: string | null })?.job_title ??
            "",
        }}
      />
    </div>
  );
}
