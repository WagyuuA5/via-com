import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { StockStatus } from "../types";

type StockBadgeProps = {
  status: StockStatus;
};

export function StockBadge({ status }: StockBadgeProps) {
  const t = useTranslations("catalog");

  if (status === "available") {
    return <Badge variant="success">{t("stockAvailable")}</Badge>;
  }
  if (status === "limited") {
    return <Badge variant="warning">{t("stockLimited")}</Badge>;
  }
  return <Badge variant="destructive">{t("stockOut")}</Badge>;
}
