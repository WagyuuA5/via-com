import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Globe, Mail, MapPin, Phone } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { AppLocale } from "@/lib/constants";
import { formatOperatingHours } from "@/lib/operating-hours";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { formatTelHref } from "@/lib/store-profile";

/**
 * Footer Navy Korporat (Fase 15 D.8):
 * - Latar navy gelap (#0f172a -> #111827)
 * - Logo di dalam kapsul putih bersih (catatan: berkas public/brand/ logo putih belum tersedia)
 * - Kolom Layanan, Perusahaan, Hubungi Kami; garis bawah; hak cipta, Kebijakan Privasi, Syarat & Ketentuan, Sitemap.
 */
export async function UserFooter() {
  const [locale, t, settings] = await Promise.all([
    getLocale() as Promise<AppLocale>,
    getTranslations(),
    getPublicSiteSettings(),
  ]);
  const isEn = locale === "en";
  const formattedHours = formatOperatingHours(
    settings.operatingHoursSchedule,
    locale
  );

  const columns = [
    {
      id: "services",
      title: isEn ? "Services" : "Layanan",
      links: [
        { href: "/sewa", label: t("nav.rent") },
        { href: "/beli", label: t("nav.buy") },
        { href: "/pengantaran", label: t("nav.delivery") },
        { href: "/servis", label: t("nav.service") },
        { href: "/garansi", label: t("nav.warranty") },
        { href: "/penawaran", label: t("common.requestQuote") },
      ],
    },
    {
      id: "company",
      title: isEn ? "Company" : "Perusahaan",
      links: [
        { href: "/tentang", label: isEn ? "Profile & Vision" : "Profil & Visi Misi" },
        { href: "/tentang#klien", label: isEn ? "Clients" : "Klien" },
        { href: "/tentang#testimoni", label: isEn ? "Testimonials" : "Testimoni" },
        { href: "/blog", label: isEn ? "News & Guides" : "Berita & Panduan" },
        { href: "/kontak", label: t("nav.contact") },
      ],
    },
  ];

  return (
    <footer className="bg-gradient-to-br from-[#0f172a] to-[#111827] pb-20 text-slate-300 lg:pb-0">
      <div className="vcom-container py-14 lg:py-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Brand, slogan & ikon sosial */}
          <div className="space-y-4 lg:col-span-4">
            <Link
              href="/"
              aria-label="Via Computer"
              className="inline-flex items-center rounded-xl bg-white px-3.5 py-2 shadow-sm focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:outline-none"
            >
              <Image
                src="/images/via-computer-logo.png"
                alt="Via Computer"
                width={1008}
                height={135}
                className="h-6 w-auto"
              />
            </Link>
            <p className="vcom-prose text-sm leading-relaxed text-slate-300">
              {t("common.tagline")}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <a
                href={`mailto:${settings.email}`}
                aria-label="Email Via Computer"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 transition-colors hover:border-[#0d6efd] hover:bg-[#0d6efd] hover:text-white"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href={formatTelHref(settings.phoneDisplay)}
                aria-label={isEn ? "Call Via Computer" : "Telepon Via Computer"}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 transition-colors hover:border-[#0d6efd] hover:bg-[#0d6efd] hover:text-white"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
              </a>
              <Link
                href="/kontak"
                aria-label={isEn ? "Store Location" : "Lokasi Toko"}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 transition-colors hover:border-[#0d6efd] hover:bg-[#0d6efd] hover:text-white"
              >
                <Globe className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Desktop columns: Layanan, Perusahaan, Hubungi Kami */}
          <div className="hidden grid-cols-3 gap-8 lg:col-span-8 lg:grid">
            {columns.map((col) => (
              <div key={col.id} className="space-y-3.5">
                <h2 className="text-sm font-bold tracking-wide text-white uppercase">
                  {col.title}
                </h2>
                <ul className="space-y-2.5 text-sm">
                  {col.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-slate-300 transition-colors hover:text-white"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            {/* Kolom Hubungi Kami */}
            <div className="space-y-3.5">
              <h2 className="text-sm font-bold tracking-wide text-white uppercase">
                {isEn ? "Contact Us" : "Hubungi Kami"}
              </h2>
              <ul className="space-y-2.5 text-sm text-slate-300">
                <li className="flex items-start gap-2.5">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-sky-400"
                    aria-hidden="true"
                  />
                  <span className="leading-relaxed">{settings.officeAddress}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone
                    className="h-4 w-4 shrink-0 text-sky-400"
                    aria-hidden="true"
                  />
                  <a
                    href={formatTelHref(settings.phoneDisplay)}
                    className="hover:text-white hover:underline"
                  >
                    {settings.phoneDisplay}
                  </a>
                </li>
                <li className="flex items-center gap-2.5">
                  <Mail
                    className="h-4 w-4 shrink-0 text-sky-400"
                    aria-hidden="true"
                  />
                  <a
                    href={`mailto:${settings.email}`}
                    className="break-all hover:text-white hover:underline"
                  >
                    {settings.email}
                  </a>
                </li>
                <li className="pt-1 text-xs text-slate-400">
                  {isEn ? "Hours" : "Jam"}: {formattedHours}
                </li>
              </ul>
            </div>
          </div>

          {/* Mobile accordion */}
          <div className="lg:hidden">
            <Accordion type="multiple" idPrefix="footer-nav" className="w-full">
              {columns.map((col) => (
                <AccordionItem
                  key={col.id}
                  value={col.id}
                  className="border-white/10"
                >
                  <AccordionTrigger className="text-sm font-semibold text-white hover:text-sky-300">
                    {col.title}
                  </AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 pb-2 text-sm">
                      {col.links.map((link) => (
                        <li key={link.href}>
                          <Link
                            href={link.href}
                            className="inline-flex min-h-[36px] items-center text-slate-300 hover:text-white"
                          >
                            {link.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </AccordionContent>
                </AccordionItem>
              ))}
              <AccordionItem value="contact" className="border-white/10">
                <AccordionTrigger className="text-sm font-semibold text-white hover:text-sky-300">
                  {isEn ? "Contact Us" : "Hubungi Kami"}
                </AccordionTrigger>
                <AccordionContent>
                  <ul className="space-y-2 pb-2 text-sm text-slate-300">
                    <li>{settings.officeAddress}</li>
                    <li>
                      <a
                        href={formatTelHref(settings.phoneDisplay)}
                        className="hover:text-white hover:underline"
                      >
                        {settings.phoneDisplay}
                      </a>
                    </li>
                    <li>
                      <a
                        href={`mailto:${settings.email}`}
                        className="break-all hover:text-white hover:underline"
                      >
                        {settings.email}
                      </a>
                    </li>
                    <li className="text-xs text-slate-400">
                      {isEn ? "Hours" : "Jam"}: {formattedHours}
                    </li>
                  </ul>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>

        <div className="my-8 h-px w-full bg-white/10" />

        <div className="flex flex-col items-start justify-between gap-4 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {settings.brandName}. {t("footer.rights")}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/kebijakan-privasi"
              className="hover:text-white hover:underline"
            >
              {t("footer.privacy")}
            </Link>
            <Link
              href="/syarat-ketentuan"
              className="hover:text-white hover:underline"
            >
              {t("footer.terms")}
            </Link>
            <a href="/sitemap.xml" className="hover:text-white hover:underline">
              Sitemap
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
