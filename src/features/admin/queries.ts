import { createClient } from "@/lib/supabase/server";
import type {
  AdminAuditLogRow,
  AdminCategoryRow,
  AdminDashboardStats,
  AdminProductRow,
  AppSettingKey,
  AppSettingRow,
  StockMovementRow,
} from "./types";

export async function getAdminDashboardData(): Promise<{
  stats: AdminDashboardStats;
  recentLogs: AdminAuditLogRow[];
}> {
  const supabase = await createClient();

  const todayJakarta = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  const [
    rfqRes,
    orderRes,
    deliveryTodayRes,
    ticketRes,
    contactRes,
    thresholdRes,
    productsRes,
    logsRes,
  ] = await Promise.all([
    supabase
      .from("rfq")
      .select("id", { count: "exact", head: true })
      .eq("status", "submitted"),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("payment_status", "proof_submitted"),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("status", ["processing", "shipped"])
      .or(
        `confirmed_delivery_date.eq.${todayJakarta},and(confirmed_delivery_date.is.null,preferred_delivery_date.eq.${todayJakarta})`
      ),
    supabase
      .from("service_tickets")
      .select("id", { count: "exact", head: true })
      .in("status", ["open", "diagnosing", "waiting_parts", "repairing"]),
    supabase
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .eq("status", "new"),
    supabase
      .from("app_settings")
      .select("value")
      .eq("key", "low_stock_threshold")
      .maybeSingle<{ value: unknown }>(),
    supabase
      .from("products")
      .select("id, is_for_sale, is_for_rent, stock_sale, is_active, rental_items(stock_available)")
      .eq("is_active", true),
    supabase
      .from("admin_audit_logs")
      .select("id, actor_id, action, entity_type, entity_id, summary, created_at, profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const thresholdRaw = Number(thresholdRes.data?.value);
  const lowStockThreshold =
    Number.isFinite(thresholdRaw) && thresholdRaw >= 0 ? thresholdRaw : 3;

  let lowStockProducts = 0;
  for (const p of (productsRes.data ?? []) as Array<{
    is_for_sale: boolean;
    is_for_rent: boolean;
    stock_sale: number;
    rental_items: { stock_available: number } | null;
  }>) {
    const lowSale = p.is_for_sale && p.stock_sale <= lowStockThreshold;
    const lowRent =
      p.is_for_rent &&
      p.rental_items !== null &&
      p.rental_items.stock_available <= lowStockThreshold;
    if (lowSale || lowRent) lowStockProducts++;
  }

  const recentLogs: AdminAuditLogRow[] = (
    (logsRes.data ?? []) as Array<{
      id: string;
      actor_id: string | null;
      action: string;
      entity_type: string;
      entity_id: string | null;
      summary: string;
      created_at: string;
      profiles: { full_name: string | null } | null;
    }>
  ).map((l) => ({
    id: l.id,
    actorId: l.actor_id,
    actorName: l.profiles?.full_name ?? "Admin",
    action: l.action,
    entityType: l.entity_type,
    entityId: l.entity_id,
    summary: l.summary,
    createdAt: l.created_at,
  }));

  return {
    stats: {
      pendingRfqs: rfqRes.count ?? 0,
      pendingPaymentProofs: orderRes.count ?? 0,
      todayDeliveries: deliveryTodayRes.count ?? 0,
      openServiceTickets: ticketRes.count ?? 0,
      newContactMessages: contactRes.count ?? 0,
      lowStockProducts,
      lowStockThreshold,
    },
    recentLogs,
  };
}

export async function getAdminCategories(): Promise<AdminCategoryRow[]> {
  const supabase = await createClient();
  const [{ data: cats }, { data: prods }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, name_en, slug, parent_id, sort_order, is_active")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase.from("products").select("category_id"),
  ]);

  const countMap = new Map<string, number>();
  for (const p of (prods ?? []) as Array<{ category_id: string | null }>) {
    if (p.category_id) {
      countMap.set(p.category_id, (countMap.get(p.category_id) ?? 0) + 1);
    }
  }

  const nameMap = new Map<string, string>();
  const rows = (cats ?? []) as Array<{
    id: string;
    name: string;
    name_en?: string | null;
    slug: string;
    parent_id: string | null;
    sort_order: number;
    is_active: boolean;
  }>;
  for (const c of rows) nameMap.set(c.id, c.name);

  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    nameEn: c.name_en ?? null,
    slug: c.slug,
    parentId: c.parent_id,
    parentName: c.parent_id ? nameMap.get(c.parent_id) ?? null : null,
    sortOrder: c.sort_order,
    isActive: c.is_active,
    productCount: countMap.get(c.id) ?? 0,
  }));
}

export type AdminProductsFilter = {
  q?: string;
  category?: string;
  mode?: "all" | "rent" | "sale";
  active?: "all" | "active" | "inactive";
  lowStock?: boolean;
  sort?: "updated_desc" | "name_asc" | "sale_price_asc";
  page?: number;
};

export async function getAdminProductsList(
  filter: AdminProductsFilter
): Promise<{
  items: AdminProductRow[];
  total: number;
  page: number;
  pageSize: number;
  lowStockThreshold: number;
}> {
  const supabase = await createClient();
  const pageSize = 15;
  const page = Math.max(1, filter.page ?? 1);

  const [{ data: thresholdRes }, { data: raw }] = await Promise.all([
    supabase
      .from("app_settings")
      .select("value")
      .eq("key", "low_stock_threshold")
      .maybeSingle<{ value: unknown }>(),
    supabase
      .from("products")
      .select(
        "id, name, name_en, slug, brand, category_id, description, description_en, specs, images, is_for_sale, is_for_rent, sale_price, stock_sale, is_active, updated_at, categories(name), rental_items(price_per_day, price_per_month, min_qty, min_duration_days, stock_total, stock_available)"
      )
      .order("updated_at", { ascending: false }),
  ]);

  const thresholdRaw = Number(thresholdRes?.value);
  const lowStockThreshold =
    Number.isFinite(thresholdRaw) && thresholdRaw >= 0 ? thresholdRaw : 3;

  type RawProd = {
    id: string;
    name: string;
    name_en?: string | null;
    slug: string;
    brand: string;
    category_id: string | null;
    description: string | null;
    description_en?: string | null;
    specs: Record<string, string> | null;
    images: string[] | null;
    is_for_sale: boolean;
    is_for_rent: boolean;
    sale_price: number | null;
    stock_sale: number;
    is_active: boolean;
    updated_at: string;
    categories: { name: string } | null;
    rental_items: {
      price_per_day: number;
      price_per_month: number;
      min_qty: number;
      min_duration_days: number;
      stock_total: number;
      stock_available: number;
    } | null;
  };

  let mapped: AdminProductRow[] = ((raw ?? []) as unknown as RawProd[]).map(
    (p) => ({
      id: p.id,
      name: p.name,
      nameEn: p.name_en ?? null,
      slug: p.slug,
      brand: p.brand,
      categoryId: p.category_id,
      categoryName: p.categories?.name ?? null,
      description: p.description,
      descriptionEn: p.description_en ?? null,
      specs: p.specs ?? {},
      images: p.images ?? [],
      isForSale: p.is_for_sale,
      isForRent: p.is_for_rent,
      salePrice: p.sale_price !== null ? Number(p.sale_price) : null,
      stockSale: p.stock_sale,
      isActive: p.is_active,
      pricePerDay: p.rental_items ? Number(p.rental_items.price_per_day) : null,
      pricePerMonth: p.rental_items
        ? Number(p.rental_items.price_per_month)
        : null,
      minQty: p.rental_items?.min_qty ?? 1,
      minDurationDays: p.rental_items?.min_duration_days ?? 1,
      stockTotal: p.rental_items?.stock_total ?? 0,
      stockAvailable: p.rental_items?.stock_available ?? 0,
      updatedAt: p.updated_at,
    })
  );

  const q = filter.q?.trim().toLowerCase();
  if (q) {
    mapped = mapped.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
    );
  }
  if (filter.category) {
    mapped = mapped.filter((p) => p.categoryId === filter.category);
  }
  if (filter.mode === "rent") mapped = mapped.filter((p) => p.isForRent);
  if (filter.mode === "sale") mapped = mapped.filter((p) => p.isForSale);
  if (filter.active === "active") mapped = mapped.filter((p) => p.isActive);
  if (filter.active === "inactive") mapped = mapped.filter((p) => !p.isActive);
  if (filter.lowStock) {
    mapped = mapped.filter(
      (p) =>
        (p.isForSale && p.stockSale <= lowStockThreshold) ||
        (p.isForRent && p.stockAvailable <= lowStockThreshold)
    );
  }

  if (filter.sort === "name_asc") {
    mapped.sort((a, b) => a.name.localeCompare(b.name, "id"));
  } else if (filter.sort === "sale_price_asc") {
    mapped.sort(
      (a, b) => (a.salePrice ?? Number.MAX_SAFE_INTEGER) - (b.salePrice ?? Number.MAX_SAFE_INTEGER)
    );
  }

  const total = mapped.length;
  const items = mapped.slice((page - 1) * pageSize, page * pageSize);

  return { items, total, page, pageSize, lowStockThreshold };
}

export async function getAdminProductDetail(
  id: string
): Promise<{
  product: AdminProductRow;
  movements: StockMovementRow[];
  hasReferences: boolean;
} | null> {
  const supabase = await createClient();
  const [{ data: raw }, { data: movs }, { count: ordCount }, { count: rfqCount }] =
    await Promise.all([
      supabase
        .from("products")
        .select(
          "id, name, name_en, slug, brand, category_id, description, description_en, specs, images, is_for_sale, is_for_rent, sale_price, stock_sale, is_active, updated_at, categories(name), rental_items(price_per_day, price_per_month, min_qty, min_duration_days, stock_total, stock_available)"
        )
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("stock_movements")
        .select("id, product_id, kind, delta, reason, created_at, profiles(full_name)")
        .eq("product_id", id)
        .order("created_at", { ascending: false })
        .limit(30),
      supabase
        .from("order_items")
        .select("id", { count: "exact", head: true })
        .eq("product_id", id),
      supabase
        .from("rfq_items")
        .select("id", { count: "exact", head: true })
        .eq("product_id", id),
    ]);

  if (!raw) return null;

  const p = raw as unknown as {
    id: string;
    name: string;
    name_en?: string | null;
    slug: string;
    brand: string;
    category_id: string | null;
    description: string | null;
    description_en?: string | null;
    specs: Record<string, string> | null;
    images: string[] | null;
    is_for_sale: boolean;
    is_for_rent: boolean;
    sale_price: number | null;
    stock_sale: number;
    is_active: boolean;
    updated_at: string;
    categories: { name: string } | null;
    rental_items: {
      price_per_day: number;
      price_per_month: number;
      min_qty: number;
      min_duration_days: number;
      stock_total: number;
      stock_available: number;
    } | null;
  };

  const product: AdminProductRow = {
    id: p.id,
    name: p.name,
    nameEn: p.name_en ?? null,
    slug: p.slug,
    brand: p.brand,
    categoryId: p.category_id,
    categoryName: p.categories?.name ?? null,
    description: p.description,
    descriptionEn: p.description_en ?? null,
    specs: p.specs ?? {},
    images: p.images ?? [],
    isForSale: p.is_for_sale,
    isForRent: p.is_for_rent,
    salePrice: p.sale_price !== null ? Number(p.sale_price) : null,
    stockSale: p.stock_sale,
    isActive: p.is_active,
    pricePerDay: p.rental_items ? Number(p.rental_items.price_per_day) : null,
    pricePerMonth: p.rental_items
      ? Number(p.rental_items.price_per_month)
      : null,
    minQty: p.rental_items?.min_qty ?? 1,
    minDurationDays: p.rental_items?.min_duration_days ?? 1,
    stockTotal: p.rental_items?.stock_total ?? 0,
    stockAvailable: p.rental_items?.stock_available ?? 0,
    updatedAt: p.updated_at,
  };

  const movements: StockMovementRow[] = (
    (movs ?? []) as Array<{
      id: string;
      product_id: string;
      kind: "sale" | "rental";
      delta: number;
      reason: string;
      created_at: string;
      profiles: { full_name: string | null } | null;
    }>
  ).map((m) => ({
    id: m.id,
    productId: m.product_id,
    kind: m.kind,
    delta: m.delta,
    reason: m.reason,
    actorName: m.profiles?.full_name ?? "Admin",
    createdAt: m.created_at,
  }));

  return {
    product,
    movements,
    hasReferences: (ordCount ?? 0) > 0 || (rfqCount ?? 0) > 0,
  };
}

export async function getAdminSettingsData(): Promise<{
  settings: Record<AppSettingKey, AppSettingRow | null>;
  auditHistory: AdminAuditLogRow[];
}> {
  const supabase = await createClient();
  const [{ data: rows }, { data: logs }] = await Promise.all([
    supabase
      .from("app_settings")
      .select("key, value, is_public, description, updated_at"),
    supabase
      .from("admin_audit_logs")
      .select("id, actor_id, action, entity_type, entity_id, summary, created_at, profiles(full_name)")
      .eq("entity_type", "app_settings")
      .order("created_at", { ascending: false })
      .limit(15),
  ]);

  const settings: Record<AppSettingKey, AppSettingRow | null> = {
    admin_mfa_required: null,
    low_stock_threshold: null,
    company_profile: null,
    trust_metrics: null,
    delivery_schedule: null,
    rfq_quote_validity_days: null,
    commerce_settings: null,
    whatsapp_contacts: null,
    whatsapp_mode: null,
  };

  for (const r of (rows ?? []) as Array<{
    key: AppSettingKey;
    value: unknown;
    is_public: boolean;
    description: string | null;
    updated_at: string;
  }>) {
    if (r.key in settings) {
      settings[r.key] = {
        key: r.key,
        value: r.value,
        isPublic: r.is_public,
        description: r.description,
        updatedAt: r.updated_at,
      };
    }
  }

  const auditHistory: AdminAuditLogRow[] = (
    (logs ?? []) as Array<{
      id: string;
      actor_id: string | null;
      action: string;
      entity_type: string;
      entity_id: string | null;
      summary: string;
      created_at: string;
      profiles: { full_name: string | null } | null;
    }>
  ).map((l) => ({
    id: l.id,
    actorId: l.actor_id,
    actorName: l.profiles?.full_name ?? "Admin",
    action: l.action,
    entityType: l.entity_type,
    entityId: l.entity_id,
    summary: l.summary,
    createdAt: l.created_at,
  }));

  return { settings, auditHistory };
}
