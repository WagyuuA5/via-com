import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ClientsPlaceholderSection } from "@/features/home/components/clients-placeholder-section";
import { CoverageSection } from "@/features/home/components/coverage-section";
import { CtaSection } from "@/features/home/components/cta-section";
import { FaqSection } from "@/features/home/components/faq-section";
import {
  FeaturedProductsSection,
  FeaturedProductsSkeleton,
} from "@/features/home/components/featured-products-section";
import { HeroSection } from "@/features/home/components/hero-section";
import { HowItWorksSection } from "@/features/home/components/how-it-works-section";
import { ServicesSection } from "@/features/home/components/services-section";
import { TrustMetricsSection } from "@/features/home/components/trust-metrics-section";
import { env } from "@/lib/env";
import { getPublicSiteSettings } from "@/lib/public-settings";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("home");

  return {
    title: t("seoTitle"),
    description: t("seoDescription"),
    openGraph: {
      title: t("seoTitle"),
      description: t("seoDescription"),
      type: "website",
      siteName: "V-com",
      url: env.appUrl,
    },
  };
}

export default async function HomePage() {
  const settings = await getPublicSiteSettings();
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "V-com",
    legalName: settings.companyLegalName,
    url: env.appUrl,
    email: settings.email,
    areaServed: "Jabodetabek, Indonesia",
    ...(settings.whatsappContacts.length > 0
      ? {
          contactPoint: settings.whatsappContacts.map((c) => ({
            "@type": "ContactPoint",
            telephone: `+${c.number}`,
            contactType: c.role || "customer service",
            name: c.label,
            availableLanguage: ["Indonesian", "English"],
          })),
        }
      : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(organizationJsonLd),
        }}
      />
      <HeroSection />
      <TrustMetricsSection />
      <ServicesSection />
      <Suspense fallback={<FeaturedProductsSkeleton />}>
        <FeaturedProductsSection />
      </Suspense>
      <HowItWorksSection />
      <CoverageSection />
      <ClientsPlaceholderSection />
      <FaqSection />
      <CtaSection />
    </>
  );
}
