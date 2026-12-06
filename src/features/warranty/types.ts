export type WarrantyCheckState =
  | { state: "active"; endDate: string }
  | { state: "expired"; endDate: string }
  | { state: "not_found" }
  | { state: "rate_limited" };

export type UserWarrantyRow = {
  id: string;
  serialNumber: string;
  productId: string | null;
  productName: string | null;
  productBrand: string | null;
  orderId: string | null;
  startDate: string;
  endDate: string;
  status: string;
  isActiveNow: boolean;
};

export type LinkWarrantyResult = {
  success: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  warrantyId?: string;
};
