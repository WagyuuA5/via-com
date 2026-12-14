import { Link } from "@/lib/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowRight, MessageCircle } from "lucide-react";
import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { getPublicSiteSettings } from "@/lib/public-settings";

export async function CtaSection() {
  const [t, tWa, settings] = await Promise.all([
    getTranslations("home.cta"),
    getTranslations("whatsapp"),
    getPublicSiteSettings(),
  ]);
  const cleanPhone = settings.whatsappNumber.replace(/\D/g, "");
  const waHref = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(tWa("prefill"))}`
    : "/kontak";

  return (
    <section className="pb-12 md:pb-20">
      <div className="vcom-container">
        <Reveal>
          <div className="rounded-2xl bg-primary px-6 py-10 text-primary-foreground sm:px-10 sm:py-14">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-2.5">
              <h2 className="vcom-h2 font-bold text-white">{t("title")}</h2>
              <p className="vcom-prose text-sm leading-relaxed text-white sm:text-base">
                {t("subtitle")}
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                variant="secondary"
                size="lg"
                asChild
                className="bg-white text-primary hover:bg-blue-50"
              >
                <Link href="/penawaran">
                  <span>{t("primaryBtn")}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>

              <Button
                variant="outline"
                size="lg"
                asChild
                className="border-white/30 bg-transparent text-white hover:bg-white/10"
              >
                <a href={waHref} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>{t("secondaryBtn")}</span>
                </a>
              </Button>
            </div>
          </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
