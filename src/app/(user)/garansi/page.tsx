import { getTranslations } from "next-intl/server";
import { ComingSoonPage } from "@/components/user/coming-soon-page";

export default async function GaransiPlaceholderPage() {
  const t = await getTranslations("nav");
  return <ComingSoonPage title={t("warranty")} />;
}
