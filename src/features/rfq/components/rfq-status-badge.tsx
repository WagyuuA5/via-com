import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { RfqStatus } from "../types";
import { getRfqStatusMeta } from "../utils";

type RfqStatusBadgeProps = {
  status: RfqStatus;
};

export function RfqStatusBadge({ status }: RfqStatusBadgeProps) {
  const t = useTranslations("rfq");
  const meta = getRfqStatusMeta(status);

  return <Badge variant={meta.badgeVariant}>{t(meta.labelKey)}</Badge>;
}
