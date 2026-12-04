import { getTranslations } from "next-intl/server";
import { ComingSoonPage } from "@/components/user/coming-soon-page";

export default async function PrivasiPlaceholderPage() {
  const t = await getTranslations("footer");
  return <ComingSoonPage title={t("privacy")} />;
}
