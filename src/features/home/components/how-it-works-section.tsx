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
    <section className="bg-surface-subtle/60 py-12 md:py-20">
      <div className="vcom-container space-y-10">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-semibold tracking-wider text-primary uppercase">
            {t("eyebrow")}
          </p>
          <h2 className="vcom-h2 font-bold text-foreground">{t("title")}</h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <Reveal key={step.title} index={idx}>
                <Card className="h-full">
                  <CardContent className="space-y-3 p-6">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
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
