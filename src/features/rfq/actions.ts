"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { verifyFileMagicBytes } from "@/lib/security/magic-bytes";
import { createClient } from "@/lib/supabase/server";
import {
  rfqSubmitSchema,
  validateRfqFile,
  validateRfqFileList,
} from "./schemas";
import type { RfqActionResult, RfqDocumentMeta } from "./types";

export async function submitRfqAction(
  formData: FormData
): Promise<RfqActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      message: "Silakan masuk atau daftar terlebih dahulu untuk mengirim penawaran.",
    };
  }

  // 1. Parse dan validasi payload JSON dengan Zod
  const rawPayload = formData.get("payload");
  if (typeof rawPayload !== "string") {
    return {
      success: false,
      message: "Data formulir tidak lengkap. Silakan coba lagi.",
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawPayload);
  } catch {
    return {
      success: false,
      message: "Format data formulir tidak valid.",
    };
  }

  const parsed = rfqSubmitSchema.safeParse(parsedJson);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "form";
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ??
        "Periksa kembali isian formulir Anda.",
      fieldErrors,
    };
  }

  const input = parsed.data;

  // 2. Validasi file lampiran di server (MIME + ekstensi + ukuran <= 5MB + maks 3 file)
  const rawFiles = formData
    .getAll("files")
    .filter((item): item is File => item instanceof File && item.size > 0);

  const listCheck = validateRfqFileList(
    rawFiles.map((f) => ({ name: f.name, size: f.size, type: f.type }))
  );
  if (!listCheck.valid) {
    return {
      success: false,
      message: listCheck.message,
      fieldErrors: { files: listCheck.message },
    };
  }

  // 3. Verifikasi ulang produk langsung dari database (JANGAN percaya harga/nama dari klien)
  const productIds = input.items.map((item) => item.productId);
  const { data: dbProducts, error: productsError } = await supabase
    .from("products")
    .select(
      "id, name, is_active, is_for_rent, rental_items(min_qty, min_duration_days)"
    )
    .in("id", productIds)
    .eq("is_active", true)
    .eq("is_for_rent", true);

  if (productsError || !dbProducts) {
    return {
      success: false,
      message: "Gagal memverifikasi daftar produk. Silakan coba lagi.",
    };
  }

  type DbProductCheck = {
    id: string;
    name: string;
    rental_items:
      | { min_qty: number; min_duration_days: number }
      | Array<{ min_qty: number; min_duration_days: number }>
      | null;
  };

  const productMap = new Map<
    string,
    { name: string; minQty: number; minDurationDays: number }
  >();

  for (const row of dbProducts as unknown as DbProductCheck[]) {
    const rental = Array.isArray(row.rental_items)
      ? row.rental_items[0]
      : row.rental_items;
    if (rental) {
      productMap.set(row.id, {
        name: row.name,
        minQty: rental.min_qty,
        minDurationDays: rental.min_duration_days,
      });
    }
  }

  for (const item of input.items) {
    const prod = productMap.get(item.productId);
    if (!prod) {
      return {
        success: false,
        message: "Salah satu produk tidak tersedia untuk disewa.",
        fieldErrors: { items: "Salah satu produk tidak tersedia untuk disewa." },
      };
    }
    if (item.quantity < prod.minQty) {
      const msg = `Jumlah minimal untuk ${prod.name} adalah ${prod.minQty} unit.`;
      return {
        success: false,
        message: msg,
        fieldErrors: { items: msg },
      };
    }
    if (input.durationDays < prod.minDurationDays) {
      const msg = `Durasi minimal untuk ${prod.name} adalah ${prod.minDurationDays} hari.`;
      return {
        success: false,
        message: msg,
        fieldErrors: { durationDays: msg },
      };
    }
  }

  // 4. Idempotency sederhana (cegah kirim ganda dalam 10 detik terakhir)
  const tenSecondsAgo = new Date(Date.now() - 10_000).toISOString();
  const { data: recentDuplicate } = await supabase
    .from("rfq")
    .select("id, rfq_number")
    .eq("user_id", user.id)
    .eq("company_name", input.companyName)
    .eq("start_date", input.startDate)
    .eq("duration_days", input.durationDays)
    .gte("created_at", tenSecondsAgo)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string; rfq_number: string }>();

  if (recentDuplicate) {
    return {
      success: true,
      rfqId: recentDuplicate.id,
      rfqNumber: recentDuplicate.rfq_number,
    };
  }

  // 5. Insert RFQ (trigger database memverifikasi batas laju <= 5/24 jam & log rfq_events)
  const { data: createdRfq, error: insertError } = await supabase
    .from("rfq")
    .insert({
      user_id: user.id,
      status: "submitted",
      company_name: input.companyName,
      contact_name: input.contactName,
      contact_email: input.contactEmail,
      contact_phone: input.contactPhone,
      contact_role: input.contactRole ? input.contactRole : null,
      company_npwp: input.companyNpwp ? input.companyNpwp : null,
      delivery_address: input.deliveryAddress,
      city: input.city,
      is_outside_jabodetabek: input.isOutsideJabodetabek,
      start_date: input.startDate,
      duration_days: input.durationDays,
      notes: input.notes ? input.notes : null,
    } as never)
    .select("id, rfq_number")
    .single<{ id: string; rfq_number: string }>();

  if (insertError || !createdRfq) {
    return {
      success: false,
      message:
        insertError?.message?.includes("maksimal 5")
          ? insertError.message
          : "Gagal menyimpan permintaan penawaran. Silakan coba lagi.",
    };
  }

  // 6. Insert rfq_items
  const itemsToInsert = input.items.map((item) => ({
    rfq_id: createdRfq.id,
    product_id: item.productId,
    quantity: item.quantity,
  }));

  const { error: itemsError } = await supabase
    .from("rfq_items")
    .insert(itemsToInsert as never);

  if (itemsError) {
    return {
      success: false,
      message: "Gagal menyimpan daftar unit penawaran.",
    };
  }

  // 7. Unggah dokumen opsional ke rfq-documents/<user_id>/<rfq_id>/<random>.<ext>
  if (rawFiles.length > 0) {
    const uploadedDocs: RfqDocumentMeta[] = [];

    for (const file of rawFiles) {
      const check = validateRfqFile({
        name: file.name,
        size: file.size,
        type: file.type,
      });
      if (!check.valid) continue;

      const storagePath = `${user.id}/${createdRfq.id}/${randomUUID()}${check.extension}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      if (!verifyFileMagicBytes(buffer, file.type)) {
        continue;
      }

      const { error: uploadError } = await supabase.storage
        .from("rfq-documents")
        .upload(storagePath, buffer, {
          contentType: file.type,
          upsert: false,
        });

      if (!uploadError) {
        uploadedDocs.push({
          path: storagePath,
          name: file.name.slice(0, 120),
          size: file.size,
          mimeType: file.type,
        });
      }
    }

    if (uploadedDocs.length > 0) {
      await supabase
        .from("rfq")
        .update({ documents: uploadedDocs } as never)
        .eq("id", createdRfq.id)
        .eq("user_id", user.id);
    }
  }

  revalidatePath("/akun/penawaran");

  return {
    success: true,
    rfqId: createdRfq.id,
    rfqNumber: createdRfq.rfq_number,
  };
}

export async function cancelRfqAction(
  rfqId: string,
  note?: string
): Promise<RfqActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  const { error } = await supabase.rpc("cancel_rfq" as never, {
    p_rfq_id: rfqId,
    p_note: note?.trim() || null,
  } as never);

  if (error) {
    return {
      success: false,
      message: error.message || "Gagal membatalkan permintaan penawaran.",
    };
  }

  revalidatePath("/akun/penawaran");
  revalidatePath(`/akun/penawaran/${rfqId}`);

  return { success: true };
}

export async function respondToQuoteAction(
  rfqId: string,
  accept: boolean,
  note?: string
): Promise<RfqActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  const { error } = await supabase.rpc("respond_to_quote" as never, {
    p_rfq_id: rfqId,
    p_accept: accept,
    p_note: note?.trim() || null,
  } as never);

  if (error) {
    return {
      success: false,
      message: error.message || "Gagal memproses tanggapan penawaran.",
    };
  }

  revalidatePath("/akun/penawaran");
  revalidatePath(`/akun/penawaran/${rfqId}`);

  return { success: true };
}
