import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default async function AccountRfqNotFound() {
  const t = await getTranslations("rfq.account");

  return (
    <section className="vcom-container py-16">
      <Card className="mx-auto max-w-lg text-center">
        <CardContent className="space-y-4 p-8">
          <h1 className="vcom-h3 font-bold text-foreground">
            Penawaran Tidak Ditemukan
          </h1>
          <p className="text-sm text-muted-foreground">
            Permintaan penawaran tidak tersedia atau Anda tidak memiliki akses
            ke dokumen ini.
          </p>
          <Button variant="primary" size="sm" asChild>
            <Link href="/akun/penawaran">{t("backToList")}</Link>
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}
