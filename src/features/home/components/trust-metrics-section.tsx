import { getTranslations } from "next-intl/server";
import { FileCheck2, RefreshCw, ShieldCheck, Timer } from "lucide-react";

/**
 * Bar Jaminan Layanan (Bagian 8.1):
 * Tanpa kartu klaim angka "500+" atau "1 Hari"; hanya 4 poin jaminan layanan faktual.
 */
export async function TrustMetricsSection() {
  const t = await getTranslations("home");

  const guarantees = [
    { icon: Timer, label: t("guarantees.sla") },
    { icon: RefreshCw, label: t("guarantees.replacement") },
    { icon: ShieldCheck, label: t("guarantees.warranty") },
    { icon: FileCheck2, label: t("guarantees.invoice") },
  ];

  return (
    <section aria-label={t("guarantees.title")} className="py-6 md:py-10">
      <div className="vcom-container">
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F5F8FD] p-4 sm:p-5 lg:grid-cols-4">
          {guarantees.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex items-center gap-2.5">
                <Icon
                  className="h-4 w-4 shrink-0 text-[#0A3D91]"
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-[#0B1220] sm:text-sm">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
