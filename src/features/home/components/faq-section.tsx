import { getLocale, getTranslations } from "next-intl/server";
import { Reveal } from "@/components/motion";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { AppLocale } from "@/lib/constants";
import { getPublicSiteContent } from "@/lib/site-content";

export async function FaqSection() {
  const locale = (await getLocale()) as AppLocale;
  const [t, content] = await Promise.all([
    getTranslations("home.faq"),
    getPublicSiteContent(locale),
  ]);

  const dbFaqs = content.faqsByGroup.home ?? [];
  const fallbackItems = t.raw("items") as Array<{ q: string; a: string }>;
  const items =
    dbFaqs.length > 0
      ? dbFaqs.map((f) => ({ q: f.question, a: f.answer }))
      : fallbackItems;

  const faqJsonLd =
    items.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: items.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.a,
            },
          })),
        }
      : null;

  return (
    <section className="py-12 md:py-20">
      {faqJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      ) : null}
      <Reveal>
        <div className="vcom-container grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-4">
            <p className="text-xs font-semibold tracking-wider text-primary uppercase">
              {t("eyebrow")}
            </p>
            <h2 className="vcom-h2 font-bold text-foreground">{t("title")}</h2>
          </div>

          <div className="lg:col-span-8">
            <Accordion type="single" collapsible className="w-full">
              {items.map((item, idx) => (
                <AccordionItem key={item.q} value={`faq-${idx}`}>
                  <AccordionTrigger>{item.q}</AccordionTrigger>
                  <AccordionContent>{item.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
