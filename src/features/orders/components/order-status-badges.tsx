import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { OrderStatus, PaymentStatus } from "../types";
import { getOrderStatusMeta, getPaymentStatusMeta } from "../utils";

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations("orders");
  const meta = getOrderStatusMeta(status);
  return <Badge variant={meta.badgeVariant}>{t(meta.labelKey)}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const t = useTranslations("orders");
  const meta = getPaymentStatusMeta(status);
  return <Badge variant={meta.badgeVariant}>{t(meta.labelKey)}</Badge>;
}
