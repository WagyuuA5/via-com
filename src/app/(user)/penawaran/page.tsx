import { getTranslations } from "next-intl/server";
import { ComingSoonPage } from "@/components/user/coming-soon-page";

export default async function PenawaranPlaceholderPage() {
  const t = await getTranslations("common");
  return <ComingSoonPage title={t("requestQuote")} />;
}
