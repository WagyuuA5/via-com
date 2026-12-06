import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { MessageCircle, RotateCcw, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { env } from "@/lib/env";

type EmptyStateProps = {
  basePath: "/sewa" | "/beli";
  whatsappNumber?: string;
};

export function EmptyState({ basePath, whatsappNumber }: EmptyStateProps) {
  const t = useTranslations("catalog");
  const tWa = useTranslations("whatsapp");
  const raw = whatsappNumber?.trim() ? whatsappNumber : env.whatsappNumber;
  const cleanPhone = raw.replace(/\D/g, "");
  const waHref = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(tWa("prefill"))}`
    : "/kontak";

  return (
    <Card>
      <CardContent className="flex flex-col items-center space-y-4 py-14 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-subtle text-primary">
          <SearchX className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-foreground">
            {t("emptyTitle")}
          </h2>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            {t("emptyDesc")}
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Button variant="primary" size="sm" asChild>
            <Link href={basePath}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{t("emptyClearFilter")}</span>
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={waHref} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>{t("emptyContactWa")}</span>
            </a>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
