import type { Database } from "@/types/database.types";

export type RfqStatus = Database["public"]["Enums"]["rfq_status"];

export type RfqRentalProductOption = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  pricePerDay: number;
  pricePerMonth: number;
  minQty: number;
  minDurationDays: number;
};

export type RfqDraftItem = {
  productId: string;
  quantity: number;
};

export type RfqDocumentMeta = {
  path: string;
  name: string;
  size: number;
  mimeType: string;
};

export type RfqDocumentWithSignedUrl = RfqDocumentMeta & {
  signedUrl: string | null;
};

export type RfqDraftState = {
  items: RfqDraftItem[];
  startDate: string;
  durationValue: number;
  durationUnit: "days" | "months";
  city: string;
  customCity: string;
  deliveryAddress: string;
  notes: string;
  companyName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  contactRole: string;
};

export type RfqSummaryRow = {
  id: string;
  rfqNumber: string;
  status: RfqStatus;
  effectiveStatus: RfqStatus;
  companyName: string;
  city: string;
  startDate: string | null;
  durationDays: number;
  totalUnits: number;
  itemTypesCount: number;
  quotedTotal: number | null;
  quoteValidUntil: string | null;
  createdAt: string;
};

export type RfqDetailItem = {
  id: string;
  productId: string;
  productName: string;
  productSlug: string | null;
  productBrand: string | null;
  quantity: number;
  unitPriceQuoted: number | null;
};

export type RfqEventRow = {
  id: string;
  fromStatus: RfqStatus | null;
  toStatus: RfqStatus;
  note: string | null;
  createdAt: string;
};

export type RfqDetailData = {
  id: string;
  rfqNumber: string;
  status: RfqStatus;
  effectiveStatus: RfqStatus;
  companyName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  contactRole: string | null;
  companyNpwp: string | null;
  deliveryAddress: string;
  city: string;
  isOutsideJabodetabek: boolean;
  startDate: string | null;
  durationDays: number;
  notes: string | null;
  quotedTotal: number | null;
  quoteValidUntil: string | null;
  createdAt: string;
  items: RfqDetailItem[];
  events: RfqEventRow[];
  documents: RfqDocumentWithSignedUrl[];
};

export type RfqActionResult = {
  success: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  rfqId?: string;
  rfqNumber?: string;
};
