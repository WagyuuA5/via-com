import type {
  RfqDraftItem,
  RfqRentalProductOption,
  RfqStatus,
} from "./types";
import { getTodayIsoDate } from "./constants";

export type RfqBadgeVariant =
  | "default"
  | "secondary"
  | "outline"
  | "success"
  | "warning"
  | "destructive";

export function isQuoteExpired(
  status: RfqStatus,
  quoteValidUntil: string | null,
  now = new Date()
): boolean {
  if (status !== "quoted" || !quoteValidUntil) return false;
  return quoteValidUntil < getTodayIsoDate(now);
}

export function getEffectiveRfqStatus(
  status: RfqStatus,
  quoteValidUntil: string | null,
  now = new Date()
): RfqStatus {
  if (isQuoteExpired(status, quoteValidUntil, now)) {
    return "expired";
  }
  return status;
}

export function getRfqStatusMeta(status: RfqStatus): {
  labelKey: string;
  badgeVariant: RfqBadgeVariant;
} {
  switch (status) {
    case "draft":
      return { labelKey: "status.draft", badgeVariant: "secondary" };
    case "submitted":
      return { labelKey: "status.submitted", badgeVariant: "default" };
    case "quoted":
      return { labelKey: "status.quoted", badgeVariant: "warning" };
    case "negotiating":
      return { labelKey: "status.negotiating", badgeVariant: "default" };
    case "accepted":
      return { labelKey: "status.accepted", badgeVariant: "success" };
    case "rejected":
      return { labelKey: "status.rejected", badgeVariant: "destructive" };
    case "cancelled":
      return { labelKey: "status.cancelled", badgeVariant: "outline" };
    case "expired":
      return { labelKey: "status.expired", badgeVariant: "secondary" };
  }
}

export function calculateIndicativeTotals(
  items: RfqDraftItem[],
  productsById: Map<string, RfqRentalProductOption>,
  durationDays: number
): {
  totalUnits: number;
  dailyTotal: number;
  monthlyTotal: number;
  estimatedPeriodTotal: number;
  requiredMinDurationDays: number;
} {
  let totalUnits = 0;
  let dailyTotal = 0;
  let monthlyTotal = 0;
  let requiredMinDurationDays = 1;

  for (const item of items) {
    const product = productsById.get(item.productId);
    if (!product) continue;
    totalUnits += item.quantity;
    dailyTotal += product.pricePerDay * item.quantity;
    monthlyTotal += product.pricePerMonth * item.quantity;
    if (product.minDurationDays > requiredMinDurationDays) {
      requiredMinDurationDays = product.minDurationDays;
    }
  }

  const safeDays = Math.max(1, durationDays);
  const fullMonths = Math.floor(safeDays / 30);
  const remainingDays = safeDays % 30;
  const estimatedPeriodTotal =
    fullMonths > 0
      ? fullMonths * monthlyTotal + remainingDays * dailyTotal
      : safeDays * dailyTotal;

  return {
    totalUnits,
    dailyTotal,
    monthlyTotal,
    estimatedPeriodTotal,
    requiredMinDurationDays,
  };
}

export function formatRfqDate(isoDate: string | null): string {
  if (!isoDate) return "-";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatRfqDateTime(isoDateTime: string): string {
  const d = new Date(isoDateTime);
  if (Number.isNaN(d.getTime())) return isoDateTime;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}
