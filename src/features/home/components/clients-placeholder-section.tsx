import { getTranslations } from "next-intl/server";
import { Building } from "lucide-react";

export async function ClientsPlaceholderSection() {
  const t = await getTranslations("home.clients");

  return (
    <section className="bg-surface-subtle/60 py-12 md:py-16">
      <div className="vcom-container space-y-6">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold tracking-wider text-primary uppercase">
            {t("eyebrow")}
          </p>
          <h2 className="vcom-h2 font-bold text-foreground">{t("title")}</h2>
          <p className="vcom-prose text-sm text-muted-foreground">
            {t("subtitle")}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="flex h-20 items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-background px-4 text-xs font-medium text-muted-foreground"
            >
              <Building className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t("slotLabel")}</span>
            </div>
          ))}
        </div>

        <p className="text-xs text-muted-foreground">{t("placeholderNote")}</p>
      </div>
    </section>
  );
}
