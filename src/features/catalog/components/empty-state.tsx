import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { ArrowRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { WhatsAppContactButton } from "@/components/user/whatsapp-contact-button";

type EmptyStateProps = {
  basePath: "/sewa" | "/beli";
  whatsappNumber?: string;
};

export function EmptyState({ basePath }: EmptyStateProps) {
  const t = useTranslations("catalog");
  const tCommon = useTranslations("common");

  return (
    <Card className="vcom-elev-1">
      <CardContent className="flex flex-col items-center space-y-5 py-14 text-center">
        {/* Ilustrasi SVG ringan buatan sendiri tanpa aset eksternal */}
        <svg
          viewBox="0 0 120 84"
          fill="none"
          aria-hidden="true"
          className="h-20 w-28 text-primary"
        >
          <rect
            x="20"
            y="10"
            width="80"
            height="52"
            rx="8"
            fill="currentColor"
            fillOpacity="0.08"
            stroke="currentColor"
            strokeOpacity="0.3"
            strokeWidth="2"
          />
          <path
            d="M10 68H110C110 72 106 74 102 74H18C14 74 10 72 10 68Z"
            fill="currentColor"
            fillOpacity="0.2"
          />
          <circle
            cx="57"
            cy="34"
            r="11"
            stroke="currentColor"
            strokeWidth="2.5"
          />
          <path
            d="M65 42L72 49"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>

        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-foreground">
            {t("emptyTitle")}
          </h2>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            {t("emptyDesc")}
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <Button variant="primary" size="sm" asChild>
            <Link href="/penawaran">
              <span>{tCommon("requestQuote")}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={basePath}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{t("emptyClearFilter")}</span>
            </Link>
          </Button>
          <WhatsAppContactButton
            variant="outline"
            size="sm"
            context={{ type: "general" }}
            label={t("emptyContactWa")}
          />
        </div>
      </CardContent>
    </Card>
  );
}
