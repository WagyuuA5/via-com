"use server";

import { revalidateAdminPath } from "./revalidate";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { buildCsvDocument } from "./csv";
import { mapAdminDbError } from "./errors";
import { AdminAuthError, requireAdmin } from "./guard";
import { getAdminOrdersList, getAdminRfqList } from "./queries-9b";
import {
  calculateQuoteTotals,
  deliveryZoneFormSchema,
  type DeliveryZoneFormInput,
} from "./schemas";
import type {
  AdminActionResult,
  OrderStatusValue,
  RfqStatusValue,
} from "./types";

function revalidateRfqPaths(rfqId?: string) {
  revalidateAdminPath("/");
  revalidateAdminPath("/rfq");
  revalidateAdminPath("/log-audit");
  if (rfqId) {
    revalidateAdminPath(`/rfq/${rfqId}`);
    revalidateAdminPath(`/rfq/${rfqId}/penawaran`);
    revalidatePath(`/akun/penawaran/${rfqId}`);
    revalidatePath(`/id/akun/penawaran/${rfqId}`);
    revalidatePath(`/en/akun/penawaran/${rfqId}`);
  }
}

function revalidateOrderPaths(orderId?: string) {
  revalidateAdminPath("/");
  revalidateAdminPath("/pesanan");
  revalidateAdminPath("/pengantaran");
  revalidateAdminPath("/log-audit");
  if (orderId) {
    revalidateAdminPath(`/pesanan/${orderId}`);
    revalidatePath(`/akun/pesanan/${orderId}`);
    revalidatePath(`/id/akun/pesanan/${orderId}`);
    revalidatePath(`/en/akun/pesanan/${orderId}`);
  }
}

export async function adminQuoteRfqAction(input: {
  rfqId: string;
  durationDays: number;
  items: { rfqItemId: string; unitPricePerDay: number; quantity: number }[];
  adjustments: { reason: string; amount: number }[];
  validUntil: string;
  note?: string;
}): Promise<AdminActionResult<{ quotedTotal: number }>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const calc = calculateQuoteTotals(
    input.items.map((i) => ({
      unitPricePerDay: i.unitPricePerDay,
      quantity: i.quantity,
    })),
    input.durationDays,
    input.adjustments
  );
  if (!calc.ok) {
    return { ok: false, error: calc.error };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_quote_rfq", {
    p_rfq_id: input.rfqId,
    p_items: input.items.map((i) => ({
      rfq_item_id: i.rfqItemId,
      unit_price_quoted: i.unitPricePerDay,
    })),
    p_adjustments: input.adjustments.map((a) => ({
      reason: a.reason.trim(),
      amount: Math.round(a.amount),
    })),
    p_valid_until: input.validUntil || null,
    p_note: input.note?.trim() || null,
  } as never);

  if (error || !data) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  const saved = data as unknown as { quoted_total: number };
  revalidateRfqPaths(input.rfqId);

  return {
    ok: true,
    data: { quotedTotal: Number(saved.quoted_total ?? calc.quotedTotal) },
    message: "Penawaran resmi berhasil dikirim ke pelanggan.",
  };
}

export async function adminSetRfqStatusAction(input: {
  rfqId: string;
  toStatus: RfqStatusValue;
  note?: string;
}): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_rfq_status", {
    p_rfq_id: input.rfqId,
    p_to_status: input.toStatus,
    p_note: input.note?.trim() || null,
  } as never);

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateRfqPaths(input.rfqId);
  return {
    ok: true,
    data: null,
    message: `Status RFQ diperbarui menjadi ${input.toStatus}.`,
  };
}

export async function adminAddInternalNoteAction(input: {
  entityType: "rfq" | "order";
  entityId: string;
  note: string;
}): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const clean = input.note?.trim() ?? "";
  if (clean.length < 2 || clean.length > 2000) {
    return {
      ok: false,
      error: "Catatan internal harus antara 2 hingga 2000 karakter.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_add_internal_note", {
    p_entity_type: input.entityType,
    p_entity_id: input.entityId,
    p_note: clean,
  } as never);

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  if (input.entityType === "rfq") revalidateRfqPaths(input.entityId);
  else revalidateOrderPaths(input.entityId);

  return { ok: true, data: null, message: "Catatan internal ditambahkan." };
}

export async function adminVerifyPaymentAction(input: {
  orderId: string;
  approve: boolean;
  receivedAmount?: number;
  note?: string;
}): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_verify_payment", {
    p_order_id: input.orderId,
    p_approve: input.approve,
    p_received_amount: input.approve ? (input.receivedAmount ?? null) : null,
    p_note: input.note?.trim() || null,
  } as never);

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateOrderPaths(input.orderId);
  return {
    ok: true,
    data: null,
    message: input.approve
      ? "Pembayaran disetujui. Pesanan masuk tahap diproses."
      : "Bukti pembayaran ditolak. Pelanggan dapat mengunggah ulang.",
  };
}

export async function adminUpdateOrderStatusAction(input: {
  orderId: string;
  toStatus: OrderStatusValue;
  note?: string;
  courier?: string;
  tracking?: string;
}): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_order_status", {
    p_order_id: input.orderId,
    p_to_status: input.toStatus,
    p_note: input.note?.trim() || null,
    p_courier: input.courier?.trim() || null,
    p_tracking: input.tracking?.trim() || null,
  } as never);

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateOrderPaths(input.orderId);
  return {
    ok: true,
    data: null,
    message: `Status pesanan diperbarui menjadi ${input.toStatus}.`,
  };
}

export async function adminCancelOrderAction(input: {
  orderId: string;
  reason: string;
  refund: boolean;
}): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_cancel_order", {
    p_order_id: input.orderId,
    p_reason: input.reason.trim(),
    p_refund: input.refund,
  } as never);

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateOrderPaths(input.orderId);
  return { ok: true, data: null, message: "Pesanan berhasil dibatalkan." };
}

export async function adminMarkRefundedAction(input: {
  orderId: string;
  amount: number;
  note: string;
}): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_mark_refunded", {
    p_order_id: input.orderId,
    p_amount: input.amount,
    p_note: input.note.trim(),
  } as never);

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateOrderPaths(input.orderId);
  return {
    ok: true,
    data: null,
    message: "Pengembalian dana (refund) berhasil dicatat.",
  };
}

export async function adminConfirmDeliveryAction(input: {
  orderId: string;
  date: string;
  window: string;
  note?: string;
}): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_confirm_delivery", {
    p_order_id: input.orderId,
    p_date: input.date,
    p_window: input.window,
    p_note: input.note?.trim() || null,
  } as never);

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateOrderPaths(input.orderId);
  return {
    ok: true,
    data: null,
    message: "Jadwal pengantaran berhasil dikonfirmasi.",
  };
}

export async function adminUpsertDeliveryZoneAction(
  input: DeliveryZoneFormInput
): Promise<AdminActionResult<{ id: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const parsed = deliveryZoneFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data zona tidak valid.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_upsert_delivery_zone", {
    p: {
      id: d.id ?? null,
      city: d.city,
      district: d.district,
      province: d.province,
      display_label: d.displayLabel ?? null,
      base_fee: d.baseFee,
      per_km_fee: d.perKmFee,
      eta_days_min: d.etaDaysMin,
      eta_days_max: d.etaDaysMax,
      latitude: d.latitude ?? null,
      longitude: d.longitude ?? null,
      is_active: d.isActive,
      fee_confirmed: d.feeConfirmed ?? false,
    },
  } as never);

  if (error || !data) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  const saved = data as unknown as { id: string };
  revalidateAdminPath("/pengantaran");
  revalidatePath("/pengantaran");
  revalidatePath("/[locale]/pengantaran", "page");
  return {
    ok: true,
    data: { id: saved.id },
    message: "Zona pengantaran berhasil disimpan.",
  };
}

export async function adminSetZoneActiveAction(
  id: string,
  active: boolean
): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_zone_active", {
    p_id: id,
    p_active: active,
  } as never);

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateAdminPath("/pengantaran");
  revalidatePath("/pengantaran");
  revalidatePath("/[locale]/pengantaran", "page");
  return {
    ok: true,
    data: null,
    message: active ? "Zona diaktifkan." : "Zona dinonaktifkan.",
  };
}

export async function adminConfirmCityZoneFeesAction(
  city: string,
  confirmed = true
): Promise<AdminActionResult<{ affected: number }>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const cleanCity = city.trim();
  if (cleanCity.length < 2) {
    return { ok: false, error: "Nama kota tidak valid." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "admin_confirm_city_zone_fees" as never,
    {
      p_city: cleanCity,
      p_confirmed: confirmed,
    } as never
  );

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  const affected = Number(data ?? 0);
  revalidateAdminPath("/pengantaran");
  revalidatePath("/pengantaran");
  revalidatePath("/[locale]/pengantaran", "page");
  return {
    ok: true,
    data: { affected },
    message: confirmed
      ? `Tarif pengantaran untuk ${affected} zona di ${cleanCity} telah dikonfirmasi.`
      : `Status konfirmasi tarif untuk ${affected} zona di ${cleanCity} dibatalkan.`,
  };
}

export async function adminExportRfqCsvAction(filters: {
  search?: string;
  status?: string;
  tab?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<AdminActionResult<{ filename: string; csv: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const { items } = await getAdminRfqList({
    ...filters,
    page: 1,
    pageSize: 5000,
  });

  const headers = [
    "Nomor RFQ",
    "Perusahaan",
    "Kontak",
    "Email",
    "Telepon",
    "Kota",
    "Durasi (Hari)",
    "Jumlah Item",
    "Status",
    "Versi Penawaran",
    "Total Penawaran (IDR)",
    "Berlaku Sampai",
    "Tanggal Dibuat",
  ];
  const rows = items.map((r) => [
    r.rfqNumber,
    r.companyName,
    r.contactName,
    r.contactEmail,
    r.contactPhone,
    r.city,
    r.durationDays,
    r.itemCount,
    r.status,
    r.quoteVersion,
    r.quotedTotal ?? "",
    r.quoteValidUntil ?? "",
    r.createdAt,
  ]);

  const dateTag = new Date().toISOString().slice(0, 10);
  return {
    ok: true,
    data: {
      filename: `vcom-rfq-${dateTag}.csv`,
      csv: buildCsvDocument(headers, rows),
    },
  };
}

export async function adminExportOrdersCsvAction(filters: {
  search?: string;
  status?: string;
  paymentStatus?: string;
  tab?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<AdminActionResult<{ filename: string; csv: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const { items } = await getAdminOrdersList({
    ...filters,
    page: 1,
    pageSize: 5000,
  });

  const headers = [
    "Nomor Pesanan",
    "Pelanggan",
    "Email",
    "Kota",
    "Status Pesanan",
    "Status Pembayaran",
    "Total (IDR)",
    "Kode Unik",
    "Preferensi Kirim",
    "Jadwal Terkonfirmasi",
    "Tanggal Dibuat",
  ];
  const rows = items.map((o) => [
    o.orderNumber,
    o.customerName,
    o.customerEmail,
    o.city,
    o.status,
    o.paymentStatus,
    o.total,
    o.paymentCode ?? "",
    o.preferredDeliveryDate ?? "",
    o.confirmedDeliveryDate ?? "",
    o.createdAt,
  ]);

  const dateTag = new Date().toISOString().slice(0, 10);
  return {
    ok: true,
    data: {
      filename: `vcom-pesanan-${dateTag}.csv`,
      csv: buildCsvDocument(headers, rows),
    },
  };
}

export async function adminQuoteOrderShippingAction(input: {
  orderId: string;
  fee: number;
  courier: string;
  eta: string;
  validHours?: number;
}): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_quote_order_shipping", {
    p_order_id: input.orderId,
    p_fee: input.fee,
    p_courier: input.courier.trim(),
    p_eta: input.eta.trim(),
    p_valid_hours: input.validHours ?? 48,
  } as never);

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateAdminPath("/pesanan");
  revalidateAdminPath(`/pesanan/${input.orderId}`);
  revalidatePath(`/akun/pesanan/${input.orderId}`);
  return { ok: true, data: null, message: "Penawaran ongkir dikirim ke pelanggan." };
}

export async function adminResolveShippingAppealAction(input: {
  orderId: string;
  decision: "accept" | "counter" | "reject";
  finalFee?: number | null;
  courier?: string | null;
  eta?: string | null;
  note?: string | null;
}): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_resolve_shipping_appeal", {
    p_order_id: input.orderId,
    p_decision: input.decision,
    p_final_fee: input.finalFee ?? null,
    p_courier: input.courier?.trim() || null,
    p_eta: input.eta?.trim() || null,
    p_note: input.note?.trim() || null,
  } as never);

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateAdminPath("/pesanan");
  revalidateAdminPath(`/pesanan/${input.orderId}`);
  revalidatePath(`/akun/pesanan/${input.orderId}`);
  return { ok: true, data: null, message: "Keputusan banding ongkir disimpan." };
}
