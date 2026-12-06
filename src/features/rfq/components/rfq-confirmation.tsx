"use client";

import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, FileText, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { env } from "@/lib/env";
import { SITE_CONFIG } from "@/lib/site-config";

type RfqConfirmationProps = {
  rfqId: string;
  rfqNumber: string;
  whatsappNumber?: string;
};

export function RfqConfirmation({
  rfqId,
  rfqNumber,
  whatsappNumber,
}: RfqConfirmationProps) {
  const t = useTranslations("rfq.wizard");
  const rawPhone = whatsappNumber?.trim() ? whatsappNumber : env.whatsappNumber;
  const cleanPhone = rawPhone.replace(/\D/g, "");
  const waHref = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
        t("waRefPrefill", { ref: rfqNumber })
      )}`
    : "/kontak";

  return (
    <Card className="mx-auto max-w-2xl">
      <CardContent className="space-y-6 p-6 text-center sm:p-10">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-success-subtle text-success">
          <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
        </span>

        <div className="space-y-2">
          <h2 className="vcom-h2 font-bold text-foreground">
            {t("successTitle")}
          </h2>
          <p className="mx-auto max-w-lg text-sm leading-relaxed text-muted-foreground">
            {t("successSubtitle")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border bg-surface-subtle/60 p-5 text-left sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              {t("referenceLabel")}
            </p>
            <p className="mt-1 text-lg font-bold tracking-tight text-primary">
              {rfqNumber}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              {t("etaLabel")}
            </p>
            <p className="mt-1 text-base font-semibold text-foreground">
              {SITE_CONFIG.rfqResponseEta}
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Button variant="primary" size="lg" asChild>
            <Link href={`/akun/penawaran/${rfqId}`}>
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>{t("viewStatusBtn")}</span>
            </Link>
          </Button>
          <Button variant="outline" size="lg" asChild>
            <a href={waHref} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>{t("whatsappBtn")}</span>
            </a>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
