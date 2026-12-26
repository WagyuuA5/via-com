import { createClient } from "@/lib/supabase/server";
import type {
  AdminAuditLogRow,
  AdminDeliveryZoneRow,
  AdminInternalNoteRow,
  AdminOrderDetail,
  AdminOrderListItem,
  AdminRfqDetail,
  AdminRfqListItem,
  AdminRfqQuoteSnapshot,
  CommerceSettings,
  DeliveryScheduleSetting,
  OrderStatusValue,
  RfqStatusValue,
} from "./types";

const DEFAULT_DELIVERY_SCHEDULE: DeliveryScheduleSetting = {
  service_days: [1, 2, 3, 4, 5, 6],
  windows: [
    { key: "pagi", label: "Pagi (09.00–12.00 WIB)", start: "09:00", end: "12:00" },
    { key: "siang", label: "Siang (12.00–15.00 WIB)", start: "12:00", end: "15:00" },
    { key: "sore", label: "Sore (15.00–18.00 WIB)", start: "15:00", end: "18:00" },
  ],
  max_advance_days: 30,
  holidays: [],
};

export async function getAdminDeliverySchedule(): Promise<DeliveryScheduleSetting> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "delivery_schedule")
    .maybeSingle<{ value: unknown }>();
  if (data?.value && typeof data.value === "object") {
    const v = data.value as Partial<DeliveryScheduleSetting>;
    return {
      service_days: Array.isArray(v.service_days) && v.service_days.length > 0 ? v.service_days : DEFAULT_DELIVERY_SCHEDULE.service_days,
      windows: Array.isArray(v.windows) && v.windows.length > 0 ? v.windows : DEFAULT_DELIVERY_SCHEDULE.windows,
      max_advance_days: typeof v.max_advance_days === "number" ? v.max_advance_days : 30,
      holidays: Array.isArray(v.holidays) ? v.holidays : [],
    };
  }
  return DEFAULT_DELIVERY_SCHEDULE;
}

export async function getAdminCommerceSettings(): Promise<CommerceSettings> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "commerce_settings")
    .maybeSingle<{ value: unknown }>();
  const raw = (data?.value && typeof data.value === "object" ? data.value : {}) as Partial<CommerceSettings>;
  return {
    bank_accounts: Array.isArray(raw.bank_accounts) ? raw.bank_accounts : [],
    invoice_seller: raw.invoice_seller && typeof raw.invoice_seller === "object" ? raw.invoice_seller : {},
    prices_include_tax: typeof raw.prices_include_tax === "boolean" ? raw.prices_include_tax : null,
    return_policy_summary: typeof raw.return_policy_summary === "string" ? raw.return_policy_summary : "",
  };
}

export async function getAdminRfqList(params: {
  search?: string;
  status?: string;
  tab?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  items: AdminRfqListItem[];
  total: number;
  statusCounts: Record<string, number>;
}> {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("rfq")
    .select(
      "id, rfq_number, company_name, contact_name, contact_email, contact_phone, city, duration_days, status, quoted_total, quote_valid_until, quote_version, created_at, rfq_items(id)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.tab === "needs_quote") {
    query = query.in("status", ["submitted", "negotiating"]);
  } else if (params.status && params.status !== "all") {
    query = query.eq("status", params.status as RfqStatusValue);
  }

  if (params.search?.trim()) {
    const q = params.search.trim().replace(/[,()]/g, "");
    query = query.or(
      `rfq_number.ilike.%${q}%,company_name.ilike.%${q}%,contact_email.ilike.%${q}%`
    );
  }
  if (params.dateFrom) {
    query = query.gte("created_at", `${params.dateFrom}T00:00:00+07:00`);
  }
  if (params.dateTo) {
    query = query.lte("created_at", `${params.dateTo}T23:59:59+07:00`);
  }

  const [{ data, count }, { data: allStatuses }] = await Promise.all([
    query,
    supabase.from("rfq").select("status"),
  ]);

  const statusCounts: Record<string, number> = {};
  for (const row of (allStatuses ?? []) as Array<{ status: string }>) {
    statusCounts[row.status] = (statusCounts[row.status] ?? 0) + 1;
  }

  const items: AdminRfqListItem[] = (
    (data ?? []) as Array<{
      id: string;
      rfq_number: string;
      company_name: string;
      contact_name: string;
      contact_email: string;
      contact_phone: string;
      city: string;
      duration_days: number;
      status: RfqStatusValue;
      quoted_total: number | null;
      quote_valid_until: string | null;
      quote_version: number;
      created_at: string;
      rfq_items: { id: string }[];
    }>
  ).map((r) => ({
    id: r.id,
    rfqNumber: r.rfq_number,
    companyName: r.company_name,
    contactName: r.contact_name,
    contactEmail: r.contact_email,
    contactPhone: r.contact_phone,
    city: r.city,
    durationDays: r.duration_days,
    status: r.status,
    quotedTotal: r.quoted_total !== null ? Number(r.quoted_total) : null,
    quoteValidUntil: r.quote_valid_until,
    quoteVersion: r.quote_version ?? 0,
    itemCount: r.rfq_items?.length ?? 0,
    createdAt: r.created_at,
  }));

  return { items, total: count ?? 0, statusCounts };
}

export async function getAdminRfqDetail(
  id: string
): Promise<AdminRfqDetail | null> {
  const supabase = await createClient();
  const [{ data: rfq }, { data: events }, { data: notes }] = await Promise.all([
    supabase
      .from("rfq")
      .select(
        "*, rfq_items(id, product_id, quantity, unit_price_quoted, products(name, slug, brand, rental_items(price_per_day, price_per_month)))"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("rfq_events")
      .select("id, from_status, to_status, note, metadata, created_at, profiles(full_name)")
      .eq("rfq_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("internal_notes")
      .select("id, note, created_at, profiles(full_name)")
      .eq("entity_type", "rfq")
      .eq("entity_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (!rfq) return null;

  const r = rfq as unknown as {
    id: string;
    rfq_number: string;
    user_id: string;
    status: RfqStatusValue;
    company_name: string;
    company_npwp: string | null;
    contact_name: string;
    contact_role: string | null;
    contact_email: string;
    contact_phone: string;
    delivery_address: string;
    city: string;
    is_outside_jabodetabek: boolean;
    start_date: string | null;
    duration_days: number;
    notes: string | null;
    quoted_total: number | null;
    quote_valid_until: string | null;
    quote_version: number;
    documents: Array<{ name: string; path: string; size: number }>;
    created_at: string;
    rfq_items: Array<{
      id: string;
      product_id: string;
      quantity: number;
      unit_price_quoted: number | null;
      products: {
        name: string;
        slug: string;
        brand: string;
        rental_items: { price_per_day: number; price_per_month: number } | null;
      } | null;
    }>;
  };

  const docs = Array.isArray(r.documents) ? r.documents : [];
  const signedDocs = await Promise.all(
    docs.map(async (doc) => {
      const { data: signed } = await supabase.storage
        .from("rfq-documents")
        .createSignedUrl(doc.path, 300);
      return {
        name: doc.name,
        path: doc.path,
        size: doc.size ?? 0,
        signedUrl: signed?.signedUrl ?? null,
      };
    })
  );

  const mappedEvents = (
    (events ?? []) as unknown as Array<{
      id: string;
      from_status: RfqStatusValue | null;
      to_status: RfqStatusValue;
      note: string | null;
      metadata: AdminRfqQuoteSnapshot | null;
      created_at: string;
      profiles: { full_name: string | null } | null;
    }>
  ).map((ev) => ({
    id: ev.id,
    fromStatus: ev.from_status,
    toStatus: ev.to_status,
    note: ev.note,
    actorName: ev.profiles?.full_name ?? "Sistem",
    metadata: ev.metadata,
    createdAt: ev.created_at,
  }));

  const mappedNotes: AdminInternalNoteRow[] = (
    (notes ?? []) as unknown as Array<{
      id: string;
      note: string;
      created_at: string;
      profiles: { full_name: string | null } | null;
    }>
  ).map((n) => ({
    id: n.id,
    note: n.note,
    actorName: n.profiles?.full_name ?? "Admin",
    createdAt: n.created_at,
  }));

  return {
    id: r.id,
    rfqNumber: r.rfq_number,
    userId: r.user_id,
    status: r.status,
    companyName: r.company_name,
    companyNpwp: r.company_npwp,
    contactName: r.contact_name,
    contactRole: r.contact_role,
    contactEmail: r.contact_email,
    contactPhone: r.contact_phone,
    deliveryAddress: r.delivery_address,
    city: r.city,
    isOutsideJabodetabek: r.is_outside_jabodetabek,
    startDate: r.start_date,
    durationDays: r.duration_days,
    notes: r.notes,
    quotedTotal: r.quoted_total !== null ? Number(r.quoted_total) : null,
    quoteValidUntil: r.quote_valid_until,
    quoteVersion: r.quote_version ?? 0,
    createdAt: r.created_at,
    items: (r.rfq_items ?? []).map((it) => ({
      id: it.id,
      productId: it.product_id,
      productName: it.products?.name ?? "Produk",
      productSlug: it.products?.slug ?? "",
      brand: it.products?.brand ?? "",
      quantity: it.quantity,
      unitPriceQuoted:
        it.unit_price_quoted !== null ? Number(it.unit_price_quoted) : null,
      indicativePerDay:
        it.products?.rental_items?.price_per_day !== undefined
          ? Number(it.products.rental_items.price_per_day)
          : null,
      indicativePerMonth:
        it.products?.rental_items?.price_per_month !== undefined
          ? Number(it.products.rental_items.price_per_month)
          : null,
    })),
    documents: signedDocs,
    events: mappedEvents,
    internalNotes: mappedNotes,
  };
}

export async function getAdminOrdersList(params: {
  search?: string;
  status?: string;
  paymentStatus?: string;
  tab?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  items: AdminOrderListItem[];
  total: number;
  tabCounts: { all: number; verify: number; readyToShip: number };
}> {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("orders")
    .select(
      "id, order_number, status, payment_status, total, payment_code, preferred_delivery_date, confirmed_delivery_date, address_snapshot, created_at, profiles!orders_user_id_fkey(full_name, email)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.tab === "verify") {
    query = query.eq("status", "pending").eq("payment_status", "proof_submitted");
  } else if (params.tab === "ready_to_ship") {
    query = query.eq("status", "processing");
  } else {
    if (params.status && params.status !== "all") {
      query = query.eq("status", params.status as OrderStatusValue);
    }
    if (params.paymentStatus && params.paymentStatus !== "all") {
      query = query.eq("payment_status", params.paymentStatus);
    }
  }

  if (params.search?.trim()) {
    const q = params.search.trim().replace(/[,()]/g, "");
    query = query.ilike("order_number", `%${q}%`);
  }
  if (params.dateFrom) {
    query = query.gte("created_at", `${params.dateFrom}T00:00:00+07:00`);
  }
  if (params.dateTo) {
    query = query.lte("created_at", `${params.dateTo}T23:59:59+07:00`);
  }

  const [{ data, count }, allRes, verifyRes, shipRes] = await Promise.all([
    query,
    supabase.from("orders").select("id", { count: "exact", head: true }),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .eq("payment_status", "proof_submitted"),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "processing"),
  ]);

  const items: AdminOrderListItem[] = (
    (data ?? []) as unknown as Array<{
      id: string;
      order_number: string;
      status: OrderStatusValue;
      payment_status: string;
      total: number;
      payment_code: number | null;
      preferred_delivery_date: string | null;
      confirmed_delivery_date: string | null;
      address_snapshot: { city?: string } | null;
      created_at: string;
      profiles: { full_name: string | null; email: string | null } | null;
    }>
  ).map((o) => ({
    id: o.id,
    orderNumber: o.order_number,
    customerName: o.profiles?.full_name ?? "Pelanggan",
    customerEmail: o.profiles?.email ?? "-",
    status: o.status,
    paymentStatus: o.payment_status,
    total: Number(o.total),
    paymentCode: o.payment_code,
    preferredDeliveryDate: o.preferred_delivery_date,
    confirmedDeliveryDate: o.confirmed_delivery_date,
    city: o.address_snapshot?.city ?? "-",
    createdAt: o.created_at,
  }));

  return {
    items,
    total: count ?? 0,
    tabCounts: {
      all: allRes.count ?? 0,
      verify: verifyRes.count ?? 0,
      readyToShip: shipRes.count ?? 0,
    },
  };
}

export async function getAdminOrderDetail(
  id: string
): Promise<AdminOrderDetail | null> {
  const supabase = await createClient();
  const [{ data: order }, { data: events }, { data: notes }] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "*, profiles!orders_user_id_fkey(full_name, email), verifier:profiles!orders_verified_by_fkey(full_name), order_items(id, product_id, name_snapshot, price_snapshot, qty)"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("orders_events")
      .select("id, from_status, to_status, note, created_at, profiles(full_name)")
      .eq("order_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("internal_notes")
      .select("id, note, created_at, profiles(full_name)")
      .eq("entity_type", "order")
      .eq("entity_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (!order) return null;

  const o = order as unknown as {
    id: string;
    order_number: string;
    user_id: string;
    status: OrderStatusValue;
    payment_status: string;
    subtotal: number;
    shipping_fee: number;
    payment_code: number | null;
    total: number;
    paid_amount: number | null;
    paid_at: string | null;
    courier_name: string | null;
    tracking_number: string | null;
    shipped_at: string | null;
    delivered_at: string | null;
    preferred_delivery_date: string | null;
    preferred_delivery_window: string | null;
    confirmed_delivery_date: string | null;
    confirmed_delivery_window: string | null;
    delivery_confirmed_at: string | null;
    customer_note: string | null;
    expires_at: string | null;
    payment_proof_path: string | null;
    address_snapshot: AdminOrderDetail["addressSnapshot"];
    created_at: string;
    profiles: { full_name: string | null; email: string | null } | null;
    verifier: { full_name: string | null } | null;
    order_items: Array<{
      id: string;
      product_id: string | null;
      name_snapshot: string;
      price_snapshot: number;
      qty: number;
    }>;
  };

  let paymentProofSignedUrl: string | null = null;
  if (o.payment_proof_path) {
    const { data: signed } = await supabase.storage
      .from("payment-proofs")
      .createSignedUrl(o.payment_proof_path, 300);
    paymentProofSignedUrl = signed?.signedUrl ?? null;
  }

  return {
    id: o.id,
    orderNumber: o.order_number,
    userId: o.user_id,
    customerName: o.profiles?.full_name ?? "Pelanggan",
    customerEmail: o.profiles?.email ?? "-",
    status: o.status,
    paymentStatus: o.payment_status,
    subtotal: Number(o.subtotal),
    shippingFee: Number(o.shipping_fee),
    paymentCode: o.payment_code,
    total: Number(o.total),
    paidAmount: o.paid_amount !== null ? Number(o.paid_amount) : null,
    paidAt: o.paid_at,
    verifiedByName: o.verifier?.full_name ?? null,
    courierName: o.courier_name,
    trackingNumber: o.tracking_number,
    shippedAt: o.shipped_at,
    deliveredAt: o.delivered_at,
    preferredDeliveryDate: o.preferred_delivery_date,
    preferredDeliveryWindow: o.preferred_delivery_window,
    confirmedDeliveryDate: o.confirmed_delivery_date,
    confirmedDeliveryWindow: o.confirmed_delivery_window,
    deliveryConfirmedAt: o.delivery_confirmed_at,
    customerNote: o.customer_note,
    expiresAt: o.expires_at,
    paymentProofPath: o.payment_proof_path,
    paymentProofSignedUrl,
    addressSnapshot: o.address_snapshot,
    createdAt: o.created_at,
    items: (o.order_items ?? []).map((it) => ({
      id: it.id,
      productId: it.product_id,
      nameSnapshot: it.name_snapshot,
      priceSnapshot: Number(it.price_snapshot),
      qty: it.qty,
    })),
    events: (
      (events ?? []) as unknown as Array<{
        id: string;
        from_status: OrderStatusValue | null;
        to_status: OrderStatusValue;
        note: string | null;
        created_at: string;
        profiles: { full_name: string | null } | null;
      }>
    ).map((ev) => ({
      id: ev.id,
      fromStatus: ev.from_status,
      toStatus: ev.to_status,
      note: ev.note,
      actorName: ev.profiles?.full_name ?? "Sistem",
      createdAt: ev.created_at,
    })),
    internalNotes: (
      (notes ?? []) as unknown as Array<{
        id: string;
        note: string;
        created_at: string;
        profiles: { full_name: string | null } | null;
      }>
    ).map((n) => ({
      id: n.id,
      note: n.note,
      actorName: n.profiles?.full_name ?? "Admin",
      createdAt: n.created_at,
    })),
  };
}

export async function getAdminDeliveryZones(): Promise<AdminDeliveryZoneRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("delivery_zones")
    .select("*")
    .order("city", { ascending: true })
    .order("district", { ascending: true });

  return (
    (data ?? []) as unknown as Array<{
      id: string;
      city: string;
      district: string;
      province: string;
      display_label: string | null;
      base_fee: number;
      per_km_fee: number;
      eta_days_min: number;
      eta_days_max: number;
      latitude: number | null;
      longitude: number | null;
      is_active: boolean;
      fee_confirmed?: boolean | null;
      updated_at: string;
    }>
  ).map((z) => ({
    id: z.id,
    city: z.city,
    district: z.district,
    province: z.province,
    displayLabel: z.display_label,
    baseFee: Number(z.base_fee),
    perKmFee: Number(z.per_km_fee),
    etaDaysMin: z.eta_days_min,
    etaDaysMax: z.eta_days_max,
    latitude: z.latitude,
    longitude: z.longitude,
    isActive: z.is_active,
    feeConfirmed: Boolean(z.fee_confirmed),
    updatedAt: z.updated_at,
  }));
}

export async function getAdminDeliveryBoard(params?: {
  dateFrom?: string;
  dateTo?: string;
  city?: string;
}): Promise<AdminOrderDetail[]> {
  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select(
      "*, profiles!orders_user_id_fkey(full_name, email), order_items(id, product_id, name_snapshot, price_snapshot, qty)"
    )
    .in("status", ["processing", "shipped"])
    .order("confirmed_delivery_date", { ascending: true, nullsFirst: false })
    .order("preferred_delivery_date", { ascending: true, nullsFirst: false })
    .limit(200);

  if (params?.city && params.city !== "all") {
    query = query.eq("address_snapshot->>city", params.city);
  }

  const { data } = await query;
  const rows = (data ?? []) as unknown as Array<{
    id: string;
    order_number: string;
    user_id: string;
    status: OrderStatusValue;
    payment_status: string;
    subtotal: number;
    shipping_fee: number;
    payment_code: number | null;
    total: number;
    paid_amount: number | null;
    paid_at: string | null;
    courier_name: string | null;
    tracking_number: string | null;
    shipped_at: string | null;
    delivered_at: string | null;
    preferred_delivery_date: string | null;
    preferred_delivery_window: string | null;
    confirmed_delivery_date: string | null;
    confirmed_delivery_window: string | null;
    delivery_confirmed_at: string | null;
    customer_note: string | null;
    expires_at: string | null;
    address_snapshot: AdminOrderDetail["addressSnapshot"];
    created_at: string;
    profiles: { full_name: string | null; email: string | null } | null;
    order_items: Array<{
      id: string;
      product_id: string | null;
      name_snapshot: string;
      price_snapshot: number;
      qty: number;
    }>;
  }>;

  const mapped: AdminOrderDetail[] = rows
    .filter((o) => {
      const effDate = o.confirmed_delivery_date ?? o.preferred_delivery_date;
      if (params?.dateFrom && (!effDate || effDate < params.dateFrom)) {
        return false;
      }
      if (params?.dateTo && (!effDate || effDate > params.dateTo)) {
        return false;
      }
      return true;
    })
    .map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      userId: o.user_id,
      customerName: o.profiles?.full_name ?? "Pelanggan",
      customerEmail: o.profiles?.email ?? "-",
      status: o.status,
      paymentStatus: o.payment_status,
      subtotal: Number(o.subtotal),
      shippingFee: Number(o.shipping_fee),
      paymentCode: o.payment_code,
      total: Number(o.total),
      paidAmount: null,
      paidAt: null,
      verifiedByName: null,
      courierName: o.courier_name,
      trackingNumber: o.tracking_number,
      shippedAt: o.shipped_at,
      deliveredAt: o.delivered_at,
      preferredDeliveryDate: o.preferred_delivery_date,
      preferredDeliveryWindow: o.preferred_delivery_window,
      confirmedDeliveryDate: o.confirmed_delivery_date,
      confirmedDeliveryWindow: o.confirmed_delivery_window,
      deliveryConfirmedAt: o.delivery_confirmed_at,
      customerNote: o.customer_note,
      expiresAt: o.expires_at,
      paymentProofPath: null,
      paymentProofSignedUrl: null,
      addressSnapshot: o.address_snapshot,
      createdAt: o.created_at,
      items: (o.order_items ?? []).map((it) => ({
        id: it.id,
        productId: it.product_id,
        nameSnapshot: it.name_snapshot,
        priceSnapshot: Number(it.price_snapshot),
        qty: it.qty,
      })),
      events: [],
      internalNotes: [],
    }));

  return mapped;
}

const SENSITIVE_AUDIT_KEYS = new Set([
  "password",
  "token",
  "secret",
  "company_npwp",
  "npwp",
  "payment_proof_path",
]);

function sanitizeAuditJson(
  raw: unknown
): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    out[k] = SENSITIVE_AUDIT_KEYS.has(k.toLowerCase()) ? "[DISARING]" : v;
  }
  return out;
}

export async function getAdminAuditLogs(params: {
  action?: string;
  entityType?: string;
  actorId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  items: AdminAuditLogRow[];
  total: number;
  actors: { id: string; name: string }[];
}> {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 25));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("admin_audit_logs")
    .select(
      "id, actor_id, action, entity_type, entity_id, summary, before_data, after_data, created_at, profiles(full_name)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.action?.trim()) {
    query = query.ilike("action", `%${params.action.trim()}%`);
  }
  if (params.entityType && params.entityType !== "all") {
    query = query.eq("entity_type", params.entityType);
  }
  if (params.actorId && params.actorId !== "all") {
    query = query.eq("actor_id", params.actorId);
  }
  if (params.dateFrom) {
    query = query.gte("created_at", `${params.dateFrom}T00:00:00+07:00`);
  }
  if (params.dateTo) {
    query = query.lte("created_at", `${params.dateTo}T23:59:59+07:00`);
  }

  const [{ data, count }, { data: adminProfiles }] = await Promise.all([
    query,
    supabase.from("profiles").select("id, full_name").eq("role", "admin"),
  ]);

  const items: AdminAuditLogRow[] = (
    (data ?? []) as unknown as Array<{
      id: string;
      actor_id: string | null;
      action: string;
      entity_type: string;
      entity_id: string | null;
      summary: string;
      before_data: unknown;
      after_data: unknown;
      created_at: string;
      profiles: { full_name: string | null } | null;
    }>
  ).map((l) => ({
    id: l.id,
    actorId: l.actor_id,
    actorName: l.profiles?.full_name ?? "Sistem",
    action: l.action,
    entityType: l.entity_type,
    entityId: l.entity_id,
    summary: l.summary,
    beforeData: sanitizeAuditJson(l.before_data),
    afterData: sanitizeAuditJson(l.after_data),
    createdAt: l.created_at,
  }));

  const actors = (
    (adminProfiles ?? []) as unknown as Array<{
      id: string;
      full_name: string | null;
    }>
  ).map((p) => ({
    id: p.id,
    name: p.full_name || "Admin",
  }));

  return { items, total: count ?? 0, actors };
}
