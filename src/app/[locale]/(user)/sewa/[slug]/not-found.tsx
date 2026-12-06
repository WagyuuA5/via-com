import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default async function SewaProductNotFound() {
  const t = await getTranslations("catalog");

  return (
    <section className="vcom-container py-16">
      <Card className="mx-auto max-w-lg text-center">
        <CardContent className="space-y-4 p-8">
          <h1 className="vcom-h3 font-bold text-foreground">
            {t("notFoundTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("notFoundDesc")}</p>
          <Button variant="primary" size="sm" asChild>
            <Link href="/sewa">{t("backToRent")}</Link>
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}
