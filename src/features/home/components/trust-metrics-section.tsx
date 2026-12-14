import { getTranslations } from "next-intl/server";
import { FileCheck2, RefreshCw, ShieldCheck, Timer } from "lucide-react";
import { CountUp, Reveal } from "@/components/motion";
import { Card, CardContent } from "@/components/ui/card";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { SITE_CONFIG } from "@/lib/site-config";

export async function TrustMetricsSection() {
  const [t, settings] = await Promise.all([
    getTranslations("home"),
    getPublicSiteSettings(),
  ]);

  const metricOverrides: Record<string, string> = {
    slaResponse: settings.trustMetrics.slaResponse,
    unitCapacity: settings.trustMetrics.unitCapacity,
    minRental: settings.trustMetrics.minRental,
  };

  const guarantees = [
    { icon: Timer, label: t("guarantees.sla") },
    { icon: RefreshCw, label: t("guarantees.replacement") },
    { icon: ShieldCheck, label: t("guarantees.warranty") },
    { icon: FileCheck2, label: t("guarantees.invoice") },
  ];

  return (
    <section
      aria-label={t("guarantees.title")}
      className="py-12 md:py-16"
    >
      <div className="vcom-container space-y-8">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {SITE_CONFIG.trustMetrics.map((metric, idx) => (
            <Reveal key={metric.id} index={idx}>
              <Card className="h-full">
                <CardContent className="p-5 sm:p-6">
                  <p className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">
                    <CountUp value={metricOverrides[metric.id] ?? metric.value} />
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    {t(`metrics.${metric.id}Label`)}
                  </p>
                </CardContent>
              </Card>
            </Reveal>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-surface-subtle/60 p-4 sm:p-5 lg:grid-cols-4">
          {guarantees.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex items-center gap-2.5">
                <Icon
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-foreground sm:text-sm">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
