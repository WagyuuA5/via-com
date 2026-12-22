import { hasSupabaseEnv } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type {
  AddressRow,
  AddressSnapshot,
  DeliveryZoneOption,
  OrderDetailData,
  OrderEventRow,
  OrderItemSnapshot,
  OrderStatus,
  OrderSummaryRow,
  PaymentStatus,
} from "./types";

export async function getActiveDeliveryZones(): Promise<DeliveryZoneOption[]> {
  if (!hasSupabaseEnv()) return [];

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("delivery_zones")
    .select(
      "id, city, district, province, base_fee, eta_days_min, eta_days_max, fee_confirmed"
    )
    .eq("is_active", true)
    .order("city", { ascending: true })
    .order("district", { ascending: true });

  if (error || !data) return [];

  type RawZone = {
    id: string;
    city: string;
    district: string;
    province: string;
    base_fee: number;
    eta_days_min: number;
    eta_days_max: number;
    fee_confirmed?: boolean | null;
  };

  return (data as unknown as RawZone[]).map((z) => ({
    id: z.id,
    city: z.city,
    district: z.district,
    province: z.province,
    baseFee: Number(z.base_fee),
    etaDaysMin: z.eta_days_min,
    etaDaysMax: z.eta_days_max,
    feeConfirmed: Boolean(z.fee_confirmed),
  }));
}

export async function getUserAddresses(): Promise<AddressRow[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("addresses")
    .select(
      "id, label, recipient, phone, street, district, city, province, postal_code, latitude, longitude, is_pin_outside_jabodetabek, is_default"
    )
    .eq("user_id", user.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  type RawAddr = {
    id: string;
    label: string;
    recipient: string;
    phone: string;
    street: string;
    district: string;
    city: string;
    province: string;
    postal_code: string;
    latitude: number | null;
    longitude: number | null;
    is_pin_outside_jabodetabek: boolean;
    is_default: boolean;
  };

  return (data as unknown as RawAddr[]).map((a) => ({
    id: a.id,
    label: a.label,
    recipient: a.recipient,
    phone: a.phone,
    street: a.street,
    district: a.district,
    city: a.city,
    province: a.province,
    postalCode: a.postal_code,
    latitude: a.latitude !== null ? Number(a.latitude) : null,
    longitude: a.longitude !== null ? Number(a.longitude) : null,
    isPinOutsideJabodetabek: Boolean(a.is_pin_outside_jabodetabek),
    isDefault: a.is_default,
  }));
}

export async function getUserOrdersList(): Promise<OrderSummaryRow[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  // Jalankan pembersihan lazy untuk pesanan pending+unpaid milik user yang sudah melewati expires_at
  await supabase.rpc("expire_own_stale_orders" as never);

  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, payment_status, subtotal, shipping_fee, payment_code, total, expires_at, created_at, order_items(qty)"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  type RawOrder = {
    id: string;
    order_number: string;
    status: OrderStatus;
    payment_status: PaymentStatus;
    subtotal: number;
    shipping_fee: number;
    payment_code: number | null;
    total: number;
    expires_at: string | null;
    created_at: string;
    order_items: Array<{ qty: number }> | null;
  };

  return (data as unknown as RawOrder[]).map((row) => ({
    id: row.id,
    orderNumber: row.order_number,
    status: row.status,
    paymentStatus: row.payment_status,
    subtotal: Number(row.subtotal),
    shippingFee: Number(row.shipping_fee),
    paymentCode: row.payment_code,
    total: Number(row.total),
    expiresAt: row.expires_at,
    itemCount: (row.order_items ?? []).reduce((s, i) => s + i.qty, 0),
    createdAt: row.created_at,
  }));
}

export async function getUserOrderDetail(
  orderId: string
): Promise<OrderDetailData | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  await supabase.rpc("expire_own_stale_orders" as never);

  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, payment_status, subtotal, shipping_fee, payment_code, total, customer_note, expires_at, payment_proof_path, address_id, address_snapshot, preferred_delivery_date, preferred_delivery_window, confirmed_delivery_date, confirmed_delivery_window, courier_name, tracking_number, created_at, order_items(id, product_id, name_snapshot, price_snapshot, qty), orders_events(id, from_status, to_status, note, created_at)"
    )
    .eq("id", orderId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data) return null;

  type RawDetail = {
    id: string;
    order_number: string;
    status: OrderStatus;
    payment_status: PaymentStatus;
    subtotal: number;
    shipping_fee: number;
    payment_code: number | null;
    total: number;
    customer_note: string | null;
    expires_at: string | null;
    payment_proof_path: string | null;
    address_id: string | null;
    address_snapshot: AddressSnapshot | null;
    preferred_delivery_date: string | null;
    preferred_delivery_window: "pagi" | "siang" | "sore" | null;
    confirmed_delivery_date: string | null;
    confirmed_delivery_window: string | null;
    courier_name: string | null;
    tracking_number: string | null;
    created_at: string;
    order_items: Array<{
      id: string;
      product_id: string | null;
      name_snapshot: string;
      price_snapshot: number;
      qty: number;
    }> | null;
    orders_events: Array<{
      id: string;
      from_status: OrderStatus | null;
      to_status: OrderStatus;
      note: string | null;
      created_at: string;
    }> | null;
  };

  const raw = data as unknown as RawDetail;

  let signedUrl: string | null = null;
  if (raw.payment_proof_path) {
    const { data: signed } = await supabase.storage
      .from("payment-proofs")
      .createSignedUrl(raw.payment_proof_path, 300);
    signedUrl = signed?.signedUrl ?? null;
  }

  let addressCoordinates: { latitude: number; longitude: number } | null = null;
  if (raw.address_id) {
    const { data: addrGeo } = await supabase
      .from("addresses")
      .select("latitude, longitude")
      .eq("id", raw.address_id)
      .eq("user_id", user.id)
      .maybeSingle<{ latitude: number | null; longitude: number | null }>();
    if (addrGeo && addrGeo.latitude !== null && addrGeo.longitude !== null) {
      addressCoordinates = {
        latitude: Number(addrGeo.latitude),
        longitude: Number(addrGeo.longitude),
      };
    }
  }

  const items: OrderItemSnapshot[] = (raw.order_items ?? []).map((i) => ({
    id: i.id,
    productId: i.product_id,
    nameSnapshot: i.name_snapshot,
    priceSnapshot: Number(i.price_snapshot),
    qty: i.qty,
  }));

  const events: OrderEventRow[] = [...(raw.orders_events ?? [])]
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

  return {
    id: raw.id,
    orderNumber: raw.order_number,
    status: raw.status,
    paymentStatus: raw.payment_status,
    subtotal: Number(raw.subtotal),
    shippingFee: Number(raw.shipping_fee),
    paymentCode: raw.payment_code,
    total: Number(raw.total),
    customerNote: raw.customer_note,
    expiresAt: raw.expires_at,
    paymentProofPath: raw.payment_proof_path,
    paymentProofSignedUrl: signedUrl,
    addressSnapshot: raw.address_snapshot,
    addressCoordinates,
    preferredDeliveryDate: raw.preferred_delivery_date,
    preferredDeliveryWindow: raw.preferred_delivery_window,
    confirmedDeliveryDate: raw.confirmed_delivery_date,
    confirmedDeliveryWindow: raw.confirmed_delivery_window,
    courierName: raw.courier_name,
    trackingNumber: raw.tracking_number,
    createdAt: raw.created_at,
    items,
    events,
  };
}
