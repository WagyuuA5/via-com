import { Link } from "@/lib/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion";
import { WhatsAppContactButton } from "@/components/user/whatsapp-contact-button";

/**
 * Banner Ajakan Sewa Laptop (Bagian 8.2):
 * - Latar cerah #F5F8FD ke #FFFFFF, border #E2E8F0, radius 16 px
 * - Judul #0B1220, 1 kalimat singkat
 * - Tombol oranye "Minta Penawaran" (tinggi 48 px) dan tombol hijau "WhatsApp" (#157F3C, tinggi 48 px)
 * - HP: tombol selebar penuh
 */
export async function CtaSection() {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("home.cta"),
  ]);
  const isEn = locale === "en";

  return (
    <section className="py-10 md:py-16">
      <div className="vcom-container">
        <Reveal>
          <div
            className="rounded-2xl border border-[#E2E8F0] px-6 py-10 shadow-[0_2px_12px_rgba(17,24,39,0.08)] sm:px-10 sm:py-12"
            style={{
              backgroundImage: "linear-gradient(135deg, #F5F8FD 0%, #FFFFFF 100%)",
            }}
          >
            <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl space-y-2.5">
                <h2 className="text-[24px] font-bold leading-snug text-[#0B1220] md:text-[32px]">
                  {t("title")}
                </h2>
                <p className="text-sm leading-relaxed text-[#475569] sm:text-base">
                  {t("subtitle")}
                </p>
              </div>

              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Link
                  href="/penawaran"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full vcom-cta-gradient px-6 text-[15px] font-semibold text-[#061B45] shadow-[0_6px_16px_rgba(10,61,145,0.22)] transition-transform hover:-translate-y-0.5 sm:w-auto"
                >
                  <span>{isEn ? "Request Quote" : "Minta Penawaran"}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                <WhatsAppContactButton
                  variant="primary"
                  size="lg"
                  context={{ type: "general" }}
                  label="WhatsApp"
                  className="h-12 w-full whitespace-nowrap rounded-full bg-[#157F3C] px-6 text-[15px] font-semibold text-white shadow-[0_6px_16px_rgba(10,61,145,0.22)] hover:bg-[#116830] sm:w-auto"
                />
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
