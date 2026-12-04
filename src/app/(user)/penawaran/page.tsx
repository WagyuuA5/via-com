import { getTranslations } from "next-intl/server";
import { ComingSoonPage } from "@/components/user/coming-soon-page";

type PenawaranPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function PenawaranPlaceholderPage({
  searchParams,
}: PenawaranPageProps) {
  const t = await getTranslations("common");
  const params = await searchParams;
  const produk = Array.isArray(params.produk)
    ? params.produk[0]
    : params.produk;

  const description = produk
    ? `Formulir penawaran sewa korporat untuk unit "${produk}" sedang disiapkan pada Fase 4. Untuk permintaan mendesak, silakan hubungi tim kami via WhatsApp.`
    : undefined;

  return <ComingSoonPage title={t("requestQuote")} description={description} />;
}
