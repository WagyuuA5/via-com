import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import { ClientMessagesProvider } from "@/components/providers/client-messages-provider";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WarrantyChecker } from "@/features/warranty/components/warranty-checker";
import { env } from "@/lib/env";
import { SITE_CONFIG } from "@/lib/site-config";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Cek Garansi Perangkat — Verifikasi Nomor Seri | Via Computama",
  description:
    "Cek status dan masa berlaku garansi perangkat laptop atau PC Anda di Via Computama menggunakan nomor seri resmi.",
  openGraph: {
    title: "Cek Garansi Perangkat | Via Computama",
    description:
      "Verifikasi status garansi perangkat Anda di Via Computama dengan nomor seri.",
    url: `${env.appUrl}/garansi`,
    type: "website",
  },
};

export default async function GaransiPage() {
  const [t, supabase] = await Promise.all([
    getTranslations("warranty"),
    createClient(),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="vcom-container py-8 sm:py-12 space-y-10">
      {/* Hero */}
      <section className="rounded-3xl border border-border bg-gradient-to-br from-surface-subtle via-surface to-surface p-6 sm:p-10">
        <div className="max-w-3xl space-y-4">
          <Badge variant="secondary" className="gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("badge")}</span>
          </Badge>
          <h1 className="vcom-h1 font-bold tracking-tight text-foreground">
            {t("pageTitle")}
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            {t("pageSubtitle")}
          </p>
        </div>
      </section>

      {/* Form Cek Garansi */}
      <ClientMessagesProvider namespaces={["warranty"]}>
        <WarrantyChecker isLoggedIn={Boolean(user)} />
      </ClientMessagesProvider>

      {/* Syarat & Cakupan Garansi */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="vcom-h2 font-bold text-foreground">
            {t("termsTitle")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {SITE_CONFIG.warrantyConfig.defaultDurationNote}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card className="border-border/80">
            <CardHeader>
              <CardTitle className="text-base">
                {t("coverageHeading")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                {SITE_CONFIG.warrantyConfig.coverageItems.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="border-border/80">
            <CardHeader>
              <CardTitle className="text-base">
                {t("exclusionHeading")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                {SITE_CONFIG.warrantyConfig.exclusionItems.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <XCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-destructive"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        <p className="text-sm text-muted-foreground">
          <Link
            href="/syarat-ketentuan"
            className="font-semibold text-primary hover:underline"
          >
            {t("termsLinkText")}
          </Link>
        </p>
      </section>
    </div>
  );
}
