"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { getTicketStatusMeta } from "../schemas";
import type { TicketStatus } from "../types";

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const t = useTranslations("service.statuses");
  const meta = getTicketStatusMeta(status);
  return <Badge variant={meta.variant}>{t(status)}</Badge>;
}
