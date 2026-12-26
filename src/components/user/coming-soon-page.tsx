import { Link } from "@/lib/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type ComingSoonPageProps = {
  title: string;
  description?: string;
};

export async function ComingSoonPage({
  title,
  description,
}: ComingSoonPageProps) {
  const t = await getTranslations("common");

  return (
    <section className="vcom-container py-12 md:py-20">
      <Card className="mx-auto max-w-2xl">
        <CardContent className="space-y-5 p-6 sm:p-10">
          <Badge>{t("comingSoonBadge")}</Badge>
          <h1 className="vcom-h2 font-bold text-foreground">{title}</h1>
          <p className="vcom-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
            {description ?? t("comingSoonDesc")}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button variant="primary" asChild>
              <Link href="/penawaran">
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>{t("requestQuote")}</span>
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{t("backHome")}</span>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
