import { AlertTriangle } from "lucide-react";
import { SITE_CONFIG } from "@/lib/site-config";

export type LegalSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

type Props = {
  title: string;
  subtitle: string;
  sections: LegalSection[];
  footerNote?: string;
};

/**
 * Banner internal DRAF hanya tampil di development dan staging (VERCEL_ENV !== 'production').
 */
function shouldShowDraftBanner(): boolean {
  if (process.env.VERCEL_ENV === "production") return false;
  if (process.env.NODE_ENV === "production" && !process.env.VERCEL_ENV) {
    return false;
  }
  return true;
}

export function LegalDocumentLayout({
  title,
  subtitle,
  sections,
  footerNote,
}: Props) {
  const showDraft = shouldShowDraftBanner();

  return (
    <article className="vcom-container max-w-4xl py-8 sm:py-12 space-y-8">
      {showDraft ? (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>
            <strong>DRAF — perlu ditinjau penasihat hukum</strong> sebelum
            publikasi produksi. Banner ini hanya tampil di lingkungan
            development/staging.
          </span>
        </div>
      ) : null}

      <header className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-medium text-muted-foreground">
          Terakhir diperbarui: {SITE_CONFIG.legalConfig.lastUpdated}
        </p>
        <h1 className="vcom-h1 font-bold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
          {subtitle}
        </p>
      </header>

      <div className="space-y-7">
        {sections.map((sec) => (
          <section key={sec.heading} className="space-y-2.5">
            <h2 className="text-lg font-bold text-foreground">{sec.heading}</h2>
            {sec.paragraphs.map((p) => (
              <p
                key={p}
                className="text-sm sm:text-base leading-relaxed text-muted-foreground"
              >
                {p}
              </p>
            ))}
            {sec.bullets && sec.bullets.length > 0 ? (
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                {sec.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>

      {footerNote ? (
        <footer className="border-t border-border pt-6 text-xs text-muted-foreground">
          {footerNote}
        </footer>
      ) : null}
    </article>
  );
}
