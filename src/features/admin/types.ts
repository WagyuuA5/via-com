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
  todayDeliveries: number;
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
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  createdAt: string;
};

export type AdminCategoryRow = {
  id: string;
  name: string;
  nameEn?: string | null;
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
  nameEn?: string | null;
  slug: string;
  brand: string;
  categoryId: string | null;
  categoryName: string | null;
  description: string | null;
  descriptionEn?: string | null;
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
  | "trust_metrics"
  | "delivery_schedule"
  | "rfq_quote_validity_days"
  | "commerce_settings"
  | "whatsapp_contacts"
  | "whatsapp_mode";

export type AppSettingRow = {
  key: AppSettingKey;
  value: unknown;
  isPublic: boolean;
  description: string | null;
  updatedAt: string;
};

export type DeliveryWindowConfig = {
  key: string;
  label: string;
  start: string;
  end: string;
};

export type DeliveryScheduleSetting = {
  service_days: number[];
  windows: DeliveryWindowConfig[];
  max_advance_days: number;
  holidays: string[];
};

export type BankAccountConfig = {
  bank: string;
  number: string;
  holder: string;
  is_active: boolean;
};

export type CommerceSettings = {
  bank_accounts: BankAccountConfig[];
  invoice_seller: {
    legalName?: string;
    npwp?: string | null;
    address?: string;
    email?: string;
    phone?: string;
  };
  prices_include_tax: boolean | null;
  return_policy_summary: string;
};

export type RfqStatusValue =
  | "draft"
  | "submitted"
  | "quoted"
  | "negotiating"
  | "accepted"
  | "rejected"
  | "cancelled"
  | "expired";

export type OrderStatusValue =
  | "pending"
  | "paid"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded";

export type AdminRfqListItem = {
  id: string;
  rfqNumber: string;
  companyName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  city: string;
  durationDays: number;
  status: RfqStatusValue;
  quotedTotal: number | null;
  quoteValidUntil: string | null;
  quoteVersion: number;
  itemCount: number;
  createdAt: string;
};

export type AdminRfqQuoteSnapshot = {
  version: number;
  items: {
    rfq_item_id: string;
    product_id: string;
    product_name: string;
    quantity: number;
    duration_days: number;
    unit_price_quoted: number;
    line_total: number;
  }[];
  items_subtotal: number;
  adjustments: { reason: string; amount: number }[];
  adjustments_total: number;
  quoted_total: number;
  valid_until: string;
};

export type AdminInternalNoteRow = {
  id: string;
  note: string;
  actorName: string | null;
  createdAt: string;
};

export type AdminRfqDetail = {
  id: string;
  rfqNumber: string;
  userId: string;
  status: RfqStatusValue;
  companyName: string;
  companyNpwp: string | null;
  contactName: string;
  contactRole: string | null;
  contactEmail: string;
  contactPhone: string;
  deliveryAddress: string;
  city: string;
  isOutsideJabodetabek: boolean;
  startDate: string | null;
  durationDays: number;
  notes: string | null;
  quotedTotal: number | null;
  quoteValidUntil: string | null;
  quoteVersion: number;
  createdAt: string;
  items: {
    id: string;
    productId: string;
    productName: string;
    productSlug: string;
    brand: string;
    quantity: number;
    unitPriceQuoted: number | null;
    indicativePerDay: number | null;
    indicativePerMonth: number | null;
  }[];
  documents: {
    name: string;
    path: string;
    size: number;
    signedUrl: string | null;
  }[];
  events: {
    id: string;
    fromStatus: RfqStatusValue | null;
    toStatus: RfqStatusValue;
    note: string | null;
    actorName: string | null;
    metadata: AdminRfqQuoteSnapshot | null;
    createdAt: string;
  }[];
  internalNotes: AdminInternalNoteRow[];
};

export type AdminOrderListItem = {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  status: OrderStatusValue;
  paymentStatus: string;
  total: number;
  paymentCode: number | null;
  preferredDeliveryDate: string | null;
  confirmedDeliveryDate: string | null;
  city: string;
  createdAt: string;
};

export type AdminOrderDetail = {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  status: OrderStatusValue;
  paymentStatus: string;
  subtotal: number;
  shippingFee: number;
  paymentCode: number | null;
  total: number;
  paidAmount: number | null;
  paidAt: string | null;
  verifiedByName: string | null;
  courierName: string | null;
  trackingNumber: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  preferredDeliveryDate: string | null;
  preferredDeliveryWindow: string | null;
  confirmedDeliveryDate: string | null;
  confirmedDeliveryWindow: string | null;
  deliveryConfirmedAt: string | null;
  customerNote: string | null;
  expiresAt: string | null;
  paymentProofPath: string | null;
  paymentProofSignedUrl: string | null;
  addressSnapshot: {
    label?: string;
    recipient?: string;
    phone?: string;
    street?: string;
    district?: string;
    city?: string;
    province?: string;
    postal_code?: string;
    latitude?: number | null;
    longitude?: number | null;
  } | null;
  createdAt: string;
  items: {
    id: string;
    productId: string | null;
    nameSnapshot: string;
    priceSnapshot: number;
    qty: number;
  }[];
  events: {
    id: string;
    fromStatus: OrderStatusValue | null;
    toStatus: OrderStatusValue;
    note: string | null;
    actorName: string | null;
    createdAt: string;
  }[];
  internalNotes: AdminInternalNoteRow[];
};

export type AdminDeliveryZoneRow = {
  id: string;
  city: string;
  district: string;
  province: string;
  displayLabel: string | null;
  baseFee: number;
  perKmFee: number;
  etaDaysMin: number;
  etaDaysMax: number;
  latitude: number | null;
  longitude: number | null;
  isActive: boolean;
  feeConfirmed: boolean;
  updatedAt: string;
};
