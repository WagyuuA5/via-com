import type { OrderStatus, PaymentStatus } from "./types";

export type OrderBadgeVariant =
  | "default"
  | "secondary"
  | "outline"
  | "success"
  | "warning"
  | "destructive";

export function calculateOrderTotal(
  subtotal: number,
  shippingFee: number,
  paymentCode: number
): number {
  const safeSub = Math.max(0, Math.round(subtotal));
  const safeShip = Math.max(0, Math.round(shippingFee));
  const safeCode = Math.min(999, Math.max(0, Math.round(paymentCode)));
  return safeSub + safeShip + safeCode;
}

export function getOrderStatusMeta(status: OrderStatus): {
  labelKey: string;
  badgeVariant: OrderBadgeVariant;
} {
  switch (status) {
    case "pending":
      return { labelKey: "orderStatus.pending", badgeVariant: "warning" };
    case "paid":
      return { labelKey: "orderStatus.paid", badgeVariant: "default" };
    case "processing":
      return { labelKey: "orderStatus.processing", badgeVariant: "default" };
    case "shipped":
      return { labelKey: "orderStatus.shipped", badgeVariant: "default" };
    case "delivered":
      return { labelKey: "orderStatus.delivered", badgeVariant: "success" };
    case "cancelled":
      return { labelKey: "orderStatus.cancelled", badgeVariant: "outline" };
    case "refunded":
      return { labelKey: "orderStatus.refunded", badgeVariant: "secondary" };
  }
}

export function getPaymentStatusMeta(status: PaymentStatus): {
  labelKey: string;
  badgeVariant: OrderBadgeVariant;
} {
  switch (status) {
    case "unpaid":
      return { labelKey: "paymentStatus.unpaid", badgeVariant: "warning" };
    case "proof_submitted":
      return {
        labelKey: "paymentStatus.proof_submitted",
        badgeVariant: "default",
      };
    case "paid":
      return { labelKey: "paymentStatus.paid", badgeVariant: "success" };
    case "failed":
      return { labelKey: "paymentStatus.failed", badgeVariant: "destructive" };
    case "refunded":
      return { labelKey: "paymentStatus.refunded", badgeVariant: "secondary" };
  }
}

export function formatOrderDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatOrderDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}
