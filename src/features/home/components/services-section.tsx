import { Link } from "@/lib/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, Building2, Laptop, Wrench } from "lucide-react";
import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Layanan Unggulan (Fase 15 D.3):
 * 3 kartu sama tinggi (SEWA, PENJUALAN, SERVIS & GARANSI):
 * - Visual atas memudar ke putih
 * - Ikon segi enam (biru / oranye / toska)
 * - Judul kapital, deskripsi rata tengah, tombol "Lihat Detail" sejajar di bawah
 * - Hover: kartu naik 8px, visual zoom 1.05
 */
export async function ServicesSection() {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("home.services"),
  ]);
  const isEn = locale === "en";

  const cards = [
    {
      href: "/sewa",
      icon: Building2,
      hexBg: "#0A3D91",
      topBg: "from-[#F5F8FD] via-white to-white",
      title: isEn ? "DEVICE RENTAL" : "SEWA PERANGKAT",
      desc: t("items.rentDesc"),
      svgAccent: "#0A3D91",
    },
    {
      href: "/beli",
      icon: Laptop,
      hexBg: "#FF8A00",
      topBg: "from-[#FFF4E5] via-white to-white",
      title: isEn ? "DEVICE SALES" : "PENJUALAN",
      desc: t("items.buyDesc"),
      svgAccent: "#FF8A00",
    },
    {
      href: "/servis",
      icon: Wrench,
      hexBg: "#0d9488",
      topBg: "from-teal-100 via-emerald-50 to-white",
      title: isEn ? "SERVICE & WARRANTY" : "SERVIS & GARANSI",
      desc: `${t("items.serviceDesc")} ${t("items.warrantyDesc")}`,
      svgAccent: "#0d9488",
    },
  ];

  return (
    <section className="py-16 md:py-20">
      <div className="vcom-container space-y-12">
        <div className="mx-auto max-w-2xl space-y-3 text-center">
          <p className="vcom-eyebrow justify-center">{t("eyebrow")}</p>
          <h2 className="vcom-h2 font-extrabold">{t("title")}</h2>
          <span className="vcom-section-bar mx-auto" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t("subtitle")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {cards.map((item, idx) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.href} index={idx} className="h-full">
                <Card className="vcom-service-card vcom-elev-2 flex h-full flex-col border-border/80 bg-white">
                  {/* Visual atas memudar halus ke putih */}
                  <div
                    className={`relative h-40 w-full overflow-hidden bg-gradient-to-b ${item.topBg}`}
                  >
                    <svg
                      viewBox="0 0 320 140"
                      className="vcom-service-card-img h-full w-full opacity-90"
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle
                        cx="260"
                        cy="36"
                        r="48"
                        fill={item.svgAccent}
                        fillOpacity="0.1"
                      />
                      <circle
                        cx="58"
                        cy="98"
                        r="34"
                        fill={item.svgAccent}
                        fillOpacity="0.08"
                      />
                      <rect
                        x="96"
                        y="28"
                        width="128"
                        height="74"
                        rx="12"
                        fill="#ffffff"
                        stroke={item.svgAccent}
                        strokeOpacity="0.28"
                        strokeWidth="2"
                      />
                      <rect
                        x="112"
                        y="44"
                        width="64"
                        height="8"
                        rx="4"
                        fill={item.svgAccent}
                        fillOpacity="0.35"
                      />
                      <rect
                        x="112"
                        y="60"
                        width="92"
                        height="6"
                        rx="3"
                        fill="#94a3b8"
                        fillOpacity="0.35"
                      />
                      <rect
                        x="112"
                        y="74"
                        width="72"
                        height="6"
                        rx="3"
                        fill="#94a3b8"
                        fillOpacity="0.25"
                      />
                    </svg>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white via-white/80 to-transparent"
                    />
                  </div>

                  {/* Ikon segi enam bertumpuk di perbatasan */}
                  <div className="relative -mt-8 flex justify-center">
                    <div
                      className="flex h-16 w-16 items-center justify-center text-white shadow-lg"
                      style={{
                        backgroundColor: item.hexBg,
                        clipPath:
                          "polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)",
                      }}
                      aria-hidden="true"
                    >
                      <Icon className="h-7 w-7" />
                    </div>
                  </div>

                  <CardContent className="flex flex-1 flex-col items-center p-6 pt-4 text-center">
                    <h3 className="text-base font-extrabold tracking-wide text-[#111827] uppercase sm:text-lg">
                      {item.title}
                    </h3>
                    <p className="mt-3 line-clamp-2 flex-1 text-sm leading-relaxed text-[#64748B] sm:line-clamp-none">
                      {item.desc}
                    </p>
                    <div className="mt-6 w-full pt-2">
                      <Button
                        variant="outline"
                        size="md"
                        asChild
                        className="w-full border-primary/30 text-primary hover:bg-primary hover:text-white"
                      >
                        <Link href={item.href}>
                          <span>{isEn ? "View Details" : "Lihat Detail"}</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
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
