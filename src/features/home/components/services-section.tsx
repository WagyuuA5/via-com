import { Link } from "@/lib/i18n/navigation";
import { getTranslations } from "next-intl/server";
import {
  ArrowUpRight,
  Building2,
  Laptop,
  ShieldCheck,
  Truck,
  Wrench,
} from "lucide-react";
import { Reveal } from "@/components/motion";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { BentoSpotlightCard } from "./bento-spotlight-card";

export async function ServicesSection() {
  const t = await getTranslations("home.services");

  const services = [
    {
      href: "/sewa",
      icon: Building2,
      title: t("items.rentTitle"),
      desc: t("items.rentDesc"),
      featured: true,
    },
    {
      href: "/beli",
      icon: Laptop,
      title: t("items.buyTitle"),
      desc: t("items.buyDesc"),
      featured: true,
    },
    {
      href: "/pengantaran",
      icon: Truck,
      title: t("items.deliveryTitle"),
      desc: t("items.deliveryDesc"),
      featured: false,
    },
    {
      href: "/servis",
      icon: Wrench,
      title: t("items.serviceTitle"),
      desc: t("items.serviceDesc"),
      featured: false,
    },
    {
      href: "/garansi",
      icon: ShieldCheck,
      title: t("items.warrantyTitle"),
      desc: t("items.warrantyDesc"),
      featured: false,
    },
  ];

  return (
    <section className="vcom-section-divider bg-surface-subtle/50 py-14 md:py-20">
      <div className="vcom-container space-y-10">
        <div className="max-w-2xl space-y-2.5">
          <p className="vcom-eyebrow">{t("eyebrow")}</p>
          <h2 className="vcom-h2 font-bold text-foreground">{t("title")}</h2>
          <p className="vcom-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t("subtitle")}
          </p>
        </div>

        {/* Bento grid asimetris: 2 layanan utama (3 kolom) + 3 layanan pendukung (2 kolom) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {services.map((service, idx) => {
            const Icon = service.icon;
            return (
              <Reveal
                key={service.href}
                index={idx}
                className={cn(
                  service.featured ? "lg:col-span-3" : "lg:col-span-2"
                )}
              >
                <BentoSpotlightCard className="h-full">
                  <Link
                    href={service.href}
                    className="group block h-full rounded-2xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <Card
                      className={cn(
                        "vcom-card-interactive vcom-elev-1 h-full transition-colors duration-150 group-hover:border-primary/40 group-hover:shadow-md",
                        service.featured &&
                          "border-primary/20 bg-gradient-to-br from-surface to-surface-subtle/40"
                      )}
                    >
                      <CardContent className="flex h-full flex-col justify-between gap-4 p-6">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-subtle text-primary ring-1 ring-primary/10">
                              <Icon className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <ArrowUpRight
                              className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                              aria-hidden="true"
                            />
                          </div>
                          <h3 className="vcom-h3 font-semibold text-foreground">
                            {service.title}
                          </h3>
                          <p className="text-sm leading-relaxed text-muted-foreground">
                            {service.desc}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                </BentoSpotlightCard>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
