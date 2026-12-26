"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { verifyFileMagicBytes } from "@/lib/security/magic-bytes";
import { createClient } from "@/lib/supabase/server";
import {
  createTicketSchema,
  MAX_SERVICE_PHOTOS,
  ticketNoteSchema,
  validateServicePhotoFile,
  type CreateTicketInput,
} from "./schemas";
import type { ServiceActionResult } from "./types";

export async function createServiceTicketAction(
  input: CreateTicketInput
): Promise<ServiceActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      message: "Silakan masuk terlebih dahulu untuk membuat tiket servis.",
    };
  }

  const parsed = createTicketSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ?? "Periksa kembali data tiket Anda.",
      fieldErrors,
    };
  }

  const d = parsed.data;
  const { data, error } = await supabase.rpc("create_service_ticket", {
    p_ticket_type: d.ticketType,
    p_device_type: d.deviceType,
    p_brand: d.brand,
    p_model: d.model || null,
    p_serial_number: d.serialNumber ? d.serialNumber.toUpperCase() : null,
    p_category: d.category,
    p_issue_description: d.issueDescription,
    p_contact_name: d.contactName,
    p_contact_phone: d.contactPhone,
    p_pickup_method: d.pickupMethod,
    p_address_id: d.pickupMethod === "jemput" ? d.addressId ?? null : null,
    p_preferred_date: d.preferredDate || null,
    p_warranty_id:
      d.ticketType === "warranty_claim" ? d.warrantyId ?? null : null,
    p_rfq_id: d.rfqId ?? null,
  } as never);

  if (error || !data) {
    return {
      success: false,
      message: error?.message ?? "Gagal membuat tiket servis.",
    };
  }

  const created = data as unknown as { id: string; ticket_number: string };

  revalidatePath("/akun/servis");
  return {
    success: true,
    ticketId: created.id,
    ticketNumber: created.ticket_number,
  };
}

export async function uploadTicketPhotosAction(
  ticketId: string,
  formData: FormData
): Promise<ServiceActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  const entries = formData.getAll("files");
  const files = entries.filter((item): item is File => item instanceof File);

  if (files.length === 0) {
    return { success: true };
  }

  if (files.length > MAX_SERVICE_PHOTOS) {
    return {
      success: false,
      message: `Maksimal ${MAX_SERVICE_PHOTOS} foto per tiket servis.`,
    };
  }

  const uploadedPaths: string[] = [];

  for (const file of files) {
    const check = validateServicePhotoFile({
      name: file.name,
      size: file.size,
      type: file.type,
    });
    if (!check.valid) {
      return { success: false, message: check.message };
    }

    const storagePath = `${user.id}/${ticketId}/${randomUUID()}${check.extension}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    if (!verifyFileMagicBytes(buffer, file.type)) {
      return {
        success: false,
        message: "Isi foto perangkat tidak sesuai dengan format gambar yang diizinkan.",
      };
    }

    const { error: uploadErr } = await supabase.storage
      .from("service-photos")
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      return {
        success: false,
        message: "Gagal mengunggah salah satu foto perangkat.",
      };
    }

    uploadedPaths.push(storagePath);
  }

  const { error: rpcError } = await supabase.rpc("add_ticket_photos", {
    p_ticket_id: ticketId,
    p_paths: uploadedPaths,
  } as never);

  if (rpcError) {
    return {
      success: false,
      message: rpcError.message || "Gagal menautkan foto ke tiket servis.",
    };
  }

  revalidatePath(`/akun/servis/${ticketId}`);
  revalidatePath("/akun/servis");
  return { success: true };
}

export async function addTicketNoteAction(input: {
  ticketId: string;
  note: string;
}): Promise<ServiceActionResult> {
  const parsed = ticketNoteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Catatan tidak valid.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  const { error } = await supabase.rpc("add_ticket_note", {
    p_ticket_id: parsed.data.ticketId,
    p_note: parsed.data.note,
  } as never);

  if (error) {
    return {
      success: false,
      message: error.message || "Gagal menambahkan catatan.",
    };
  }

  revalidatePath(`/akun/servis/${parsed.data.ticketId}`);
  return { success: true };
}

export async function cancelServiceTicketAction(
  ticketId: string,
  note?: string
): Promise<ServiceActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  const { error } = await supabase.rpc("cancel_service_ticket", {
    p_ticket_id: ticketId,
    p_note: note?.trim() || null,
  } as never);

  if (error) {
    return {
      success: false,
      message: error.message || "Gagal membatalkan tiket servis.",
    };
  }

  revalidatePath(`/akun/servis/${ticketId}`);
  revalidatePath("/akun/servis");
  return { success: true };
}

export async function respondServiceEstimateAction(
  ticketId: string,
  approve: boolean,
): Promise<ServiceActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      message: "Silakan masuk terlebih dahulu untuk menjawab estimasi biaya.",
    };
  }

  const { error } = await supabase.rpc("respond_service_estimate", {
    p_ticket_id: ticketId,
    p_approve: approve,
  } as never);

  if (error) {
    return {
      success: false,
      message: error.message ?? "Gagal memproses jawaban estimasi biaya.",
    };
  }

  revalidatePath(`/akun/servis/${ticketId}`);
  revalidatePath("/akun/servis");
  return { success: true };
}
