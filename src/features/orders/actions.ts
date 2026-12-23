"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { verifyFileMagicBytes } from "@/lib/security/magic-bytes";
import { createClient } from "@/lib/supabase/server";
import {
  addressSchema,
  checkoutSubmitSchema,
  validatePaymentProofFile,
  type AddressInput,
  type CheckoutSubmitInput,
} from "./schemas";
import type { OrderActionResult } from "./types";

export async function createAddressAction(
  input: AddressInput
): Promise<OrderActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0] ?? "form");
      if (!fieldErrors[k]) fieldErrors[k] = issue.message;
    }
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Periksa data alamat Anda.",
      fieldErrors,
    };
  }

  if (parsed.data.isDefault) {
    await supabase
      .from("addresses")
      .update({ is_default: false } as never)
      .eq("user_id", user.id);
  }

  const { data, error } = await supabase
    .from("addresses")
    .insert({
      user_id: user.id,
      label: parsed.data.label,
      recipient: parsed.data.recipient,
      phone: parsed.data.phone,
      street: parsed.data.street,
      district: parsed.data.district,
      city: parsed.data.city,
      province: parsed.data.province,
      postal_code: parsed.data.postalCode,
      latitude: parsed.data.latitude ?? null,
      longitude: parsed.data.longitude ?? null,
      is_default: parsed.data.isDefault ?? false,
    } as never)
    .select("id")
    .single<{ id: string }>();

  if (error || !data) {
    return { success: false, message: "Gagal menyimpan alamat." };
  }

  revalidatePath("/akun/alamat");
  revalidatePath("/checkout");
  return { success: true, addressId: data.id };
}

export async function deleteAddressAction(
  addressId: string
): Promise<OrderActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  const { error } = await supabase
    .from("addresses")
    .delete()
    .eq("id", addressId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, message: "Gagal menghapus alamat." };
  }

  revalidatePath("/akun/alamat");
  revalidatePath("/checkout");
  return { success: true };
}

export async function setDefaultAddressAction(
  addressId: string
): Promise<OrderActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  await supabase
    .from("addresses")
    .update({ is_default: false } as never)
    .eq("user_id", user.id);

  const { error } = await supabase
    .from("addresses")
    .update({ is_default: true } as never)
    .eq("id", addressId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, message: "Gagal mengubah alamat utama." };
  }

  revalidatePath("/akun/alamat");
  revalidatePath("/checkout");
  return { success: true };
}

export async function placeOrderAction(
  input: CheckoutSubmitInput
): Promise<OrderActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      message: "Silakan masuk terlebih dahulu untuk membuat pesanan.",
    };
  }

  const parsed = checkoutSubmitSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0] ?? "form");
      if (!fieldErrors[k]) fieldErrors[k] = issue.message;
    }
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Periksa data checkout Anda.",
      fieldErrors,
    };
  }

  const { data, error } = await supabase.rpc("create_order" as never, {
    p_address_id: parsed.data.addressId,
    p_items: parsed.data.items,
    p_note: parsed.data.note || null,
  } as never);

  if (error || !data) {
    return {
      success: false,
      message:
        error?.message || "Gagal membuat pesanan. Periksa stok atau alamat Anda.",
    };
  }

  const created = data as unknown as { id: string; order_number: string };

  revalidatePath("/akun/pesanan");
  revalidatePath("/beli");

  return {
    success: true,
    orderId: created.id,
    orderNumber: created.order_number,
  };
}

export async function uploadPaymentProofAction(
  orderId: string,
  formData: FormData
): Promise<OrderActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { success: false, message: "Pilih file bukti transfer terlebih dahulu." };
  }

  const check = validatePaymentProofFile({
    name: file.name,
    size: file.size,
    type: file.type,
  });
  if (!check.valid) {
    return { success: false, message: check.message };
  }

  const storagePath = `${user.id}/${orderId}/${randomUUID()}${check.extension}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  if (!verifyFileMagicBytes(buffer, file.type)) {
    return {
      success: false,
      message: "Isi berkas tidak sesuai dengan format gambar/PDF yang diizinkan.",
    };
  }

  const { error: uploadError } = await supabase.storage
    .from("payment-proofs")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return {
      success: false,
      message: "Gagal mengunggah bukti transfer. Silakan coba lagi.",
    };
  }

  const { error: rpcError } = await supabase.rpc(
    "submit_payment_proof" as never,
    {
      p_order_id: orderId,
      p_path: storagePath,
    } as never
  );

  if (rpcError) {
    return {
      success: false,
      message: rpcError.message || "Gagal mencatat bukti transfer.",
    };
  }

  revalidatePath("/akun/pesanan");
  revalidatePath(`/akun/pesanan/${orderId}`);
  revalidatePath(`/akun/pesanan/${orderId}/bayar`);

  return { success: true };
}

export async function cancelOrderAction(
  orderId: string,
  note?: string
): Promise<OrderActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  const { error } = await supabase.rpc("cancel_order" as never, {
    p_order_id: orderId,
    p_note: note?.trim() || null,
  } as never);

  if (error) {
    return {
      success: false,
      message: error.message || "Gagal membatalkan pesanan.",
    };
  }

  revalidatePath("/akun/pesanan");
  revalidatePath(`/akun/pesanan/${orderId}`);
  revalidatePath("/beli");

  return { success: true };
}

export async function respondShippingQuoteAction(input: {
  orderId: string;
  action: "approve" | "appeal" | "cancel";
  proposedFee?: number | null;
  reason?: string | null;
}): Promise<OrderActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  const { error } = await supabase.rpc(
    "customer_respond_shipping_quote" as never,
    {
      p_order_id: input.orderId,
      p_action: input.action,
      p_proposed_fee: input.proposedFee ?? null,
      p_reason: input.reason?.trim() || null,
    } as never
  );

  if (error) {
    return {
      success: false,
      message: error.message || "Gagal memproses respons ongkir.",
    };
  }

  revalidatePath("/akun/pesanan");
  revalidatePath(`/akun/pesanan/${input.orderId}`);
  revalidatePath(`/akun/pesanan/${input.orderId}/bayar`);

  return { success: true };
}
