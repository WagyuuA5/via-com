import { hasSupabaseEnv } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type {
  RfqDetailData,
  RfqDetailItem,
  RfqDocumentMeta,
  RfqDocumentWithSignedUrl,
  RfqEventRow,
  RfqRentalProductOption,
  RfqStatus,
  RfqSummaryRow,
} from "./types";
import { getEffectiveRfqStatus } from "./utils";

export async function getRentableProductsForRfq(): Promise<
  RfqRentalProductOption[]
> {
  if (!hasSupabaseEnv()) return [];

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, slug, name, brand, rental_items(price_per_day, price_per_month, min_qty, min_duration_days)"
    )
    .eq("is_active", true)
    .eq("is_for_rent", true)
    .order("name", { ascending: true });

  if (error || !data) return [];

  type RawRow = {
    id: string;
    slug: string;
    name: string;
    brand: string;
    rental_items:
      | {
          price_per_day: number;
          price_per_month: number;
          min_qty: number;
          min_duration_days: number;
        }
      | Array<{
          price_per_day: number;
          price_per_month: number;
          min_qty: number;
          min_duration_days: number;
        }>
      | null;
  };

  return (data as unknown as RawRow[])
    .map((row) => {
      const rental = Array.isArray(row.rental_items)
        ? row.rental_items[0]
        : row.rental_items;
      if (!rental) return null;

      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        brand: row.brand,
        pricePerDay: Number(rental.price_per_day),
        pricePerMonth: Number(rental.price_per_month),
        minQty: rental.min_qty,
        minDurationDays: rental.min_duration_days,
      };
    })
    .filter((item): item is RfqRentalProductOption => item !== null);
}

export async function getDeliveryCitiesForRfq(): Promise<string[]> {
  if (!hasSupabaseEnv()) return [];

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("delivery_zones")
    .select("city")
    .eq("is_active", true)
    .order("city", { ascending: true });

  if (error || !data) return [];
  const rows = data as Array<{ city: string }>;
  return Array.from(new Set(rows.map((r) => r.city)));
}

export async function getUserRfqList(): Promise<RfqSummaryRow[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data, error } = await supabase
    .from("rfq")
    .select(
      "id, rfq_number, status, company_name, city, start_date, duration_days, quoted_total, quote_valid_until, created_at, rfq_items(quantity)"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  type RawSummary = {
    id: string;
    rfq_number: string;
    status: RfqStatus;
    company_name: string;
    city: string;
    start_date: string | null;
    duration_days: number;
    quoted_total: number | null;
    quote_valid_until: string | null;
    created_at: string;
    rfq_items: Array<{ quantity: number }> | null;
  };

  return (data as unknown as RawSummary[]).map((row) => {
    const items = row.rfq_items ?? [];
    const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);

    return {
      id: row.id,
      rfqNumber: row.rfq_number,
      status: row.status,
      effectiveStatus: getEffectiveRfqStatus(row.status, row.quote_valid_until),
      companyName: row.company_name,
      city: row.city,
      startDate: row.start_date,
      durationDays: row.duration_days,
      totalUnits,
      itemTypesCount: items.length,
      quotedTotal: row.quoted_total !== null ? Number(row.quoted_total) : null,
      quoteValidUntil: row.quote_valid_until,
      createdAt: row.created_at,
    };
  });
}

export async function getUserRfqDetail(
  rfqId: string
): Promise<RfqDetailData | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data, error } = await supabase
    .from("rfq")
    .select(
      "id, rfq_number, status, company_name, contact_name, contact_email, contact_phone, contact_role, company_npwp, delivery_address, city, is_outside_jabodetabek, start_date, duration_days, notes, quoted_total, quote_valid_until, documents, created_at, rfq_items(id, product_id, quantity, unit_price_quoted, products(name, slug, brand)), rfq_events(id, from_status, to_status, note, created_at)"
    )
    .eq("id", rfqId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data) return null;

  type RawDetail = {
    id: string;
    rfq_number: string;
    status: RfqStatus;
    company_name: string;
    contact_name: string;
    contact_email: string;
    contact_phone: string;
    contact_role: string | null;
    company_npwp: string | null;
    delivery_address: string;
    city: string;
    is_outside_jabodetabek: boolean;
    start_date: string | null;
    duration_days: number;
    notes: string | null;
    quoted_total: number | null;
    quote_valid_until: string | null;
    documents: unknown;
    created_at: string;
    rfq_items: Array<{
      id: string;
      product_id: string;
      quantity: number;
      unit_price_quoted: number | null;
      products: { name: string; slug: string; brand: string } | null;
    }> | null;
    rfq_events: Array<{
      id: string;
      from_status: RfqStatus | null;
      to_status: RfqStatus;
      note: string | null;
      created_at: string;
    }> | null;
  };

  const raw = data as unknown as RawDetail;

  const items: RfqDetailItem[] = (raw.rfq_items ?? []).map((item) => ({
    id: item.id,
    productId: item.product_id,
    productName: item.products?.name ?? "Perangkat",
    productSlug: item.products?.slug ?? null,
    productBrand: item.products?.brand ?? null,
    quantity: item.quantity,
    unitPriceQuoted:
      item.unit_price_quoted !== null ? Number(item.unit_price_quoted) : null,
  }));

  const events: RfqEventRow[] = [...(raw.rfq_events ?? [])]
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    )
    .map((ev) => ({
      id: ev.id,
      fromStatus: ev.from_status,
      toStatus: ev.to_status,
      note: ev.note,
      createdAt: ev.created_at,
    }));

  const rawDocs = Array.isArray(raw.documents)
    ? (raw.documents as RfqDocumentMeta[])
    : [];

  // Buat signed URL berumur pendek (5 menit) untuk dokumen privat di rfq-documents
  const documents: RfqDocumentWithSignedUrl[] = await Promise.all(
    rawDocs.map(async (doc) => {
      const { data: signed } = await supabase.storage
        .from("rfq-documents")
        .createSignedUrl(doc.path, 300);

      return {
        ...doc,
        signedUrl: signed?.signedUrl ?? null,
      };
    })
  );

  return {
    id: raw.id,
    rfqNumber: raw.rfq_number,
    status: raw.status,
    effectiveStatus: getEffectiveRfqStatus(raw.status, raw.quote_valid_until),
    companyName: raw.company_name,
    contactName: raw.contact_name,
    contactEmail: raw.contact_email,
    contactPhone: raw.contact_phone,
    contactRole: raw.contact_role,
    companyNpwp: raw.company_npwp,
    deliveryAddress: raw.delivery_address,
    city: raw.city,
    isOutsideJabodetabek: raw.is_outside_jabodetabek,
    startDate: raw.start_date,
    durationDays: raw.duration_days,
    notes: raw.notes,
    quotedTotal: raw.quoted_total !== null ? Number(raw.quoted_total) : null,
    quoteValidUntil: raw.quote_valid_until,
    createdAt: raw.created_at,
    items,
    events,
    documents,
  };
}
