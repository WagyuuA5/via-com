import { getTranslations } from "next-intl/server";
import { ClipboardList, FileCheck, Truck } from "lucide-react";
import { Reveal } from "@/components/motion";
import { Card, CardContent } from "@/components/ui/card";

export async function HowItWorksSection() {
  const t = await getTranslations("home.howItWorks");

  const steps = [
    {
      icon: ClipboardList,
      title: t("step1Title"),
      desc: t("step1Desc"),
    },
    {
      icon: FileCheck,
      title: t("step2Title"),
      desc: t("step2Desc"),
    },
    {
      icon: Truck,
      title: t("step3Title"),
      desc: t("step3Desc"),
    },
  ];

  return (
    <section className="vcom-section-divider bg-surface-subtle/50 py-14 md:py-20">
      <div className="vcom-container space-y-10">
        <div className="max-w-2xl space-y-2.5">
          <p className="vcom-eyebrow">{t("eyebrow")}</p>
          <h2 className="vcom-h2 font-bold text-foreground">{t("title")}</h2>
        </div>

        <div className="relative grid grid-cols-1 gap-6 md:grid-cols-3">
          {/* Garis penghubung garis waktu (desktop) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-11 right-12 left-12 hidden h-0.5 bg-gradient-to-r from-primary/20 via-sky-500/40 to-primary/20 md:block"
          />
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <Reveal key={step.title} index={idx}>
                <Card className="vcom-elev-1 relative h-full bg-surface">
                  <CardContent className="space-y-3.5 p-6">
                    <div className="flex items-center justify-between">
                      <span className="relative z-10 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-sky-600 text-primary-foreground shadow-xs">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs font-bold tracking-widest text-primary/70">
                        0{idx + 1}
                      </span>
                    </div>
                    <h3 className="vcom-h3 font-semibold text-foreground">
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {step.desc}
                    </p>
                  </CardContent>
                </Card>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
