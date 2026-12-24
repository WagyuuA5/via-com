import { Link } from "@/lib/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { WhatsAppContactButton } from "@/components/user/whatsapp-contact-button";

/**
 * CTA Penutup Biru (Fase 15 D.7):
 * - Tombol kuning "Form Konsultasi" (/penawaran)
 * - Tombol hijau "WhatsApp" (membuka pilihan Admin 1 / Admin 2)
 */
export async function CtaSection() {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("home.cta"),
  ]);
  const isEn = locale === "en";

  return (
    <section className="py-12 md:py-20">
      <div className="vcom-container">
        <Reveal>
          <div
            className="vcom-elev-3 relative overflow-hidden rounded-2xl px-6 py-12 text-white ring-1 ring-white/15 sm:px-12 sm:py-16"
            style={{ backgroundImage: "var(--hero-gradient)" }}
          >
            <div
              aria-hidden="true"
              className="vcom-hero-grid pointer-events-none absolute inset-0 opacity-60"
            />
            <div className="relative z-10 flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-2xl space-y-3">
                <h2 className="vcom-h2 font-extrabold text-white">
                  {t("title")}
                </h2>
                <p className="vcom-prose text-sm leading-relaxed text-blue-100 sm:text-base">
                  {t("subtitle")}
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button variant="yellow" size="lg" asChild>
                  <Link href="/penawaran">
                    <span>{isEn ? "Consultation Form" : "Form Konsultasi"}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>

                <WhatsAppContactButton
                  variant="primary"
                  size="lg"
                  context={{ type: "general" }}
                  label="WhatsApp"
                  className="bg-[#16a34a] text-white shadow-[0_6px_18px_-6px_rgba(22,163,74,0.5)] hover:bg-[#15803d]"
                />
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
