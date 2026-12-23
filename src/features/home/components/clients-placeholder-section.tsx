import { getLocale, getTranslations } from "next-intl/server";
import { Marquee, Reveal } from "@/components/motion";
import { Card, CardContent } from "@/components/ui/card";
import type { AppLocale } from "@/lib/constants";
import { getPublicSiteContent } from "@/lib/site-content";

/**
 * Menampilkan bagian Logo Klien (Marquee) dan Testimoni HANYA bila ada data aktif
 * di database (tanpa slot placeholder kosong).
 */
export async function ClientsPlaceholderSection() {
  const locale = (await getLocale()) as AppLocale;
  const [t, content] = await Promise.all([
    getTranslations("home.clients"),
    getPublicSiteContent(locale),
  ]);

  const { clientLogos, testimonials } = content;
  if (clientLogos.length === 0 && testimonials.length === 0) {
    return null;
  }

  return (
    <section className="bg-surface-subtle/50 py-12 md:py-20">
      <div className="vcom-container space-y-12">
        {clientLogos.length > 0 ? (
          <Reveal>
            <div className="space-y-6">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-semibold tracking-wider text-primary uppercase">
                  {t("eyebrow")}
                </p>
                <h2 className="vcom-h2 font-bold text-foreground">
                  {t("title")}
                </h2>
              </div>
              <Marquee
                ariaLabel={
                  locale === "en"
                    ? "Trusted client logos"
                    : "Logo klien yang mempercayai Via Computer"
                }
                items={clientLogos.map((l) => ({
                  id: l.id,
                  name: l.name,
                  logoUrl: l.logoUrl,
                  url: l.url,
                }))}
              />
            </div>
          </Reveal>
        ) : null}

        {testimonials.length > 0 ? (
          <div className="space-y-6">
            <h2 className="vcom-h2 font-bold text-foreground">
              {locale === "en" ? "Client Testimonials" : "Testimoni Klien"}
            </h2>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {testimonials.map((item, idx) => (
                <Reveal key={item.id} index={idx}>
                  <Card className="h-full">
                    <CardContent className="flex h-full flex-col justify-between space-y-4 p-6">
                      <blockquote className="text-sm leading-relaxed text-foreground">
                        &ldquo;{item.quote}&rdquo;
                      </blockquote>
                      <div className="border-t border-border pt-3">
                        <p className="text-sm font-semibold text-foreground">
                          {item.authorName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {[item.authorRole, item.company]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </Reveal>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
