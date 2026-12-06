import { Link } from "@/lib/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowRight, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getDeliveryCoverageCities } from "../queries";

export async function CoverageSection() {
  const t = await getTranslations("home.coverage");
  const cities = await getDeliveryCoverageCities();

  return (
    <section className="py-12 md:py-20">
      <div className="vcom-container space-y-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold tracking-wider text-primary uppercase">
              {t("eyebrow")}
            </p>
            <h2 className="vcom-h2 font-bold text-foreground">{t("title")}</h2>
            <p className="vcom-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t("subtitle")}
            </p>
          </div>

          <Button variant="outline" size="sm" asChild>
            <Link href="/pengantaran">
              <span>{t("checkCoverage")}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cities.map((item) => (
            <Card key={item.city}>
              <CardContent className="flex items-center justify-between gap-3 p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-subtle text-primary">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {item.city}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.province}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-muted-foreground">
                  {item.etaDaysMin === item.etaDaysMax
                    ? `${item.etaDaysMin}`
                    : `${item.etaDaysMin}–${item.etaDaysMax}`}{" "}
                  {t("etaUnit")}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
