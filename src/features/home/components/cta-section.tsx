import { Link } from "@/lib/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { WhatsAppContactButton } from "@/components/user/whatsapp-contact-button";

export async function CtaSection() {
  const t = await getTranslations("home.cta");

  return (
    <section className="pb-12 md:pb-20">
      <div className="vcom-container">
        <Reveal>
          <div className="vcom-elev-3 relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-blue-600 to-sky-600 px-6 py-10 text-primary-foreground ring-1 ring-white/15 sm:px-10 sm:py-14">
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

                <WhatsAppContactButton
                  variant="cta-light"
                  size="lg"
                  context={{ type: "general" }}
                  label={t("secondaryBtn")}
                />
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
