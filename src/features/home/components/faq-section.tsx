import { getTranslations } from "next-intl/server";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export async function FaqSection() {
  const t = await getTranslations("home.faq");
  const items = t.raw("items") as Array<{ q: string; a: string }>;

  return (
    <section className="py-12 md:py-20">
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
    </section>
  );
}
