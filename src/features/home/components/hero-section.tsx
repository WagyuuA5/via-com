import { Link } from "@/lib/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, CheckCircle2, ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { AppLocale } from "@/lib/constants";
import { getPublicSiteContent } from "@/lib/site-content";

export async function HeroSection() {
  const locale = (await getLocale()) as AppLocale;
  const [t, content] = await Promise.all([
    getTranslations("home"),
    getPublicSiteContent(locale),
  ]);

  const hero = content.homeHero;
  const headline = hero?.headline?.trim() || t("heroTitle");
  const subheadline = hero?.subheadline?.trim() || t("heroSubtitle");
  const primaryCta = hero?.primary_cta_label?.trim() || t("heroPrimaryCta");
  const secondaryCta = hero?.secondary_cta_label?.trim() || t("heroSecondaryCta");

  const highlights = [
    t("heroVisualItems.qc"),
    t("heroVisualItems.sla"),
    t("heroVisualItems.b2b"),
  ];

  return (
    <section className="border-b border-border bg-gradient-to-b from-surface-subtle/80 to-background py-12 md:py-20">
      <div className="vcom-container grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Badge>{t("heroBadge")}</Badge>

          <h1 className="vcom-h1 font-bold text-foreground">{headline}</h1>

          <p className="vcom-prose text-base leading-relaxed text-muted-foreground sm:text-lg">
            {subheadline}
          </p>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
            <Button variant="primary" size="lg" asChild>
              <Link href="/penawaran">
                <span>{primaryCta}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>

            <Button variant="outline" size="lg" asChild>
              <Link href="/beli">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span>{secondaryCta}</span>
              </Link>
            </Button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <Card className="vcom-hero-float border-primary/15 bg-surface shadow-sm">
            <CardContent className="space-y-4 p-6 sm:p-8">
              <p className="text-xs font-semibold tracking-wider text-primary uppercase">
                {t("heroVisualTitle")}
              </p>
              <ul className="space-y-3.5">
                {highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 text-sm font-medium text-foreground"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
