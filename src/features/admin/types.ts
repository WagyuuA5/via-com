export type AdminActionResult<T = unknown> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export type AdminSessionContext = {
  userId: string;
  email: string;
  fullName: string;
  role: "admin";
  aal: "aal1" | "aal2";
  mfaRequired: boolean;
};

export type AdminDashboardStats = {
  pendingRfqs: number;
  pendingPaymentProofs: number;
  openServiceTickets: number;
  newContactMessages: number;
  lowStockProducts: number;
  lowStockThreshold: number;
};

export type AdminAuditLogRow = {
  id: string;
  actorId: string | null;
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  createdAt: string;
};

export type AdminCategoryRow = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  parentName: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount: number;
};

export type AdminProductRow = {
  id: string;
  name: string;
  slug: string;
  brand: string;
  categoryId: string | null;
  categoryName: string | null;
  description: string | null;
  specs: Record<string, string>;
  images: string[];
  isForSale: boolean;
  isForRent: boolean;
  salePrice: number | null;
  stockSale: number;
  isActive: boolean;
  pricePerDay: number | null;
  pricePerMonth: number | null;
  minQty: number;
  minDurationDays: number;
  stockTotal: number;
  stockAvailable: number;
  updatedAt: string;
};

export type StockMovementRow = {
  id: string;
  productId: string;
  kind: "sale" | "rental";
  delta: number;
  reason: string;
  actorName: string | null;
  createdAt: string;
};

export type AppSettingKey =
  | "admin_mfa_required"
  | "low_stock_threshold"
  | "company_profile"
  | "trust_metrics";

export type AppSettingRow = {
  key: AppSettingKey;
  value: unknown;
  isPublic: boolean;
  description: string | null;
  updatedAt: string;
};
