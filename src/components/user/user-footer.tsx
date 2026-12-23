import { Link } from "@/lib/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Laptop, Mail, MapPin, Phone } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Separator } from "@/components/ui/separator";
import type { AppLocale } from "@/lib/constants";
import { formatOperatingHours } from "@/lib/operating-hours";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { formatTelHref } from "@/lib/store-profile";
import { formatWhatsAppDisplay } from "@/lib/whatsapp";
import { WhatsAppContactButton } from "./whatsapp-contact-button";

export async function UserFooter() {
  const [locale, t, settings] = await Promise.all([
    getLocale() as Promise<AppLocale>,
    getTranslations(),
    getPublicSiteSettings(),
  ]);
  const formattedHours = formatOperatingHours(
    settings.operatingHoursSchedule,
    locale
  );

  const columns = [
    {
      id: "services",
      title: t("footer.servicesTitle"),
      links: [
        { href: "/sewa", label: t("nav.rent") },
        { href: "/beli", label: t("nav.buy") },
        { href: "/penawaran", label: t("common.requestQuote") },
        { href: "/pengantaran", label: t("nav.delivery") },
        { href: "/servis", label: t("nav.service") },
        { href: "/garansi", label: t("nav.warranty") },
      ],
    },
    {
      id: "company",
      title: t("footer.companyTitle"),
      links: [
        { href: "/tentang", label: t("footer.about") },
        { href: "/blog", label: t("footer.blog") },
        { href: "/kontak", label: t("nav.contact") },
      ],
    },
    {
      id: "help",
      title: t("footer.helpTitle"),
      links: [
        { href: "/syarat-ketentuan", label: t("footer.terms") },
        { href: "/kebijakan-privasi", label: t("footer.privacy") },
      ],
    },
  ];

  return (
    <footer className="border-t border-border bg-surface-subtle/40 pb-20 lg:pb-0">
      <div className="vcom-container py-12 lg:py-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Brand & Kontak */}
          <div className="space-y-4 lg:col-span-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-foreground"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Laptop className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>{t("common.brand")}</span>
            </Link>
            <p className="vcom-prose text-sm leading-relaxed text-muted-foreground">
              {t("common.tagline")}
            </p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>{settings.officeAddress}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <a
                  href={formatTelHref(settings.phoneDisplay)}
                  className="hover:text-primary hover:underline"
                >
                  {settings.phoneDisplay}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <a
                  href={`mailto:${settings.email}`}
                  className="hover:text-primary hover:underline"
                >
                  {settings.email}
                </a>
              </li>
              {settings.whatsappContacts.length > 0 ? (
                <li className="pt-1">
                  <WhatsAppContactButton
                    variant="link"
                    context={{ type: "general" }}
                    label={`WhatsApp: ${settings.whatsappContacts.map((c) => `${c.label} (${formatWhatsAppDisplay(c.number)})`).join(" / ")}`}
                    className="text-xs"
                  />
                </li>
              ) : null}
            </ul>
          </div>

          {/* Desktop link columns */}
          <div className="hidden grid-cols-3 gap-8 lg:col-span-5 lg:grid">
            {columns.map((col) => (
              <div key={col.id} className="space-y-3">
                <h2 className="text-sm font-semibold text-foreground">
                  {col.title}
                </h2>
                <ul className="space-y-2 text-sm">
                  {col.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-muted-foreground transition-colors hover:text-primary"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Mobile Accordion */}
          <div className="lg:hidden">
            <Accordion type="multiple" idPrefix="footer-nav" className="w-full">
              {columns.map((col) => (
                <AccordionItem key={col.id} value={col.id}>
                  <AccordionTrigger>{col.title}</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2">
                      {col.links.map((link) => (
                        <li key={link.href}>
                          <Link
                            href={link.href}
                            className="inline-flex min-h-[36px] items-center text-sm text-muted-foreground hover:text-primary"
                          >
                            {link.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>

          {/* Area Layanan */}
          <div className="space-y-3 lg:col-span-3">
            <h2 className="text-sm font-semibold text-foreground">
              {t("footer.coverageTitle")}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t("footer.coverageText")}
            </p>
            <p className="text-xs text-muted-foreground">
              {formattedHours}
            </p>
          </div>
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col items-start justify-between gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <span>
            &copy; {new Date().getFullYear()} {settings.companyLegalName}.{" "}
            {t("footer.rights")}
          </span>
          <span>v-com.id</span>
        </div>
      </div>
    </footer>
  );
}
