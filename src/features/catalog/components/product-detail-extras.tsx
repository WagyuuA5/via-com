"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Check, Share2, ShieldCheck, Truck } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ShareButtonProps = {
  title: string;
  url: string;
};

export function ProductShareButton({ title, url }: ShareButtonProps) {
  const t = useTranslations("catalog");
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Pengguna membatalkan dialog share
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleShare}
      aria-label={t("share")}
      className="min-h-[40px]"
    >
      {copied ? (
        <Check className="h-4 w-4 text-success" aria-hidden="true" />
      ) : (
        <Share2 className="h-4 w-4" aria-hidden="true" />
      )}
      <span>{copied ? t("linkCopied") : t("share")}</span>
    </Button>
  );
}

type ProductDetailTabsProps = {
  specsNode: ReactNode;
  description: string | null;
};

export function ProductDetailTabs({
  specsNode,
  description,
}: ProductDetailTabsProps) {
  const t = useTranslations("catalog");
  const [tab, setTab] = useState<"specs" | "desc" | "delivery">("specs");

  const tabs: Array<{ id: "specs" | "desc" | "delivery"; label: string }> = [
    { id: "specs", label: t("tabSpecs") },
    ...(description ? [{ id: "desc" as const, label: t("tabDescription") }] : []),
    { id: "delivery", label: t("tabDeliveryWarranty") },
  ];

  return (
    <div className="space-y-4 pt-2">
      <div
        role="tablist"
        aria-label={t("specsTitle")}
        className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-surface-muted p-1"
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cn(
              "min-h-[40px] flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              tab === item.id
                ? "bg-background text-primary shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="vcom-fade-up">
        {tab === "specs" ? specsNode : null}
        {tab === "desc" && description ? (
          <p className="vcom-prose text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
        {tab === "delivery" ? (
          <div className="space-y-3 rounded-xl border border-border bg-surface-subtle/40 p-4 text-sm text-muted-foreground">
            <p className="leading-relaxed">{t("deliveryWarrantySummary")}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/pengantaran"
                className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
              >
                <Truck className="h-4 w-4" aria-hidden="true" />
                <span>{t("tabDeliveryWarranty")}</span>
              </Link>
              <Link
                href="/garansi"
                className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Via Computama Warranty</span>
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
