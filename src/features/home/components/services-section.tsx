import { Link } from "@/lib/i18n/navigation";
import { getTranslations } from "next-intl/server";
import {
  Building2,
  Laptop,
  ShieldCheck,
  Truck,
  Wrench,
} from "lucide-react";
import { Reveal } from "@/components/motion";
import { Card, CardContent } from "@/components/ui/card";

export async function ServicesSection() {
  const t = await getTranslations("home.services");

  const services = [
    {
      href: "/sewa",
      icon: Building2,
      title: t("items.rentTitle"),
      desc: t("items.rentDesc"),
    },
    {
      href: "/beli",
      icon: Laptop,
      title: t("items.buyTitle"),
      desc: t("items.buyDesc"),
    },
    {
      href: "/pengantaran",
      icon: Truck,
      title: t("items.deliveryTitle"),
      desc: t("items.deliveryDesc"),
    },
    {
      href: "/servis",
      icon: Wrench,
      title: t("items.serviceTitle"),
      desc: t("items.serviceDesc"),
    },
    {
      href: "/garansi",
      icon: ShieldCheck,
      title: t("items.warrantyTitle"),
      desc: t("items.warrantyDesc"),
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
          <p className="vcom-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t("subtitle")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service, idx) => {
            const Icon = service.icon;
            return (
              <Reveal key={service.href} index={idx}>
                <Link
                  href={service.href}
                  className="group block h-full rounded-2xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <Card className="vcom-card-interactive h-full transition-colors duration-150 group-hover:border-primary/40 group-hover:shadow-md">
                    <CardContent className="space-y-3 p-6">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-subtle text-primary">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <h3 className="vcom-h3 font-semibold text-foreground">
                        {service.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {service.desc}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
