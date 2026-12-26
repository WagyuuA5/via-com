"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  deliveryPreferenceSchema,
  validateDeliveryPreferenceDate,
} from "./schemas";
import type { DeliveryPreferenceResult, DeliveryWindow } from "./types";

export async function setDeliveryPreferenceAction(input: {
  orderId: string;
  date: string;
  window: DeliveryWindow;
  etaDaysMin?: number;
}): Promise<DeliveryPreferenceResult> {
  const parsed = deliveryPreferenceSchema.safeParse({
    orderId: input.orderId,
    date: input.date,
    window: input.window,
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      success: false,
      message: "Periksa kembali tanggal dan rentang waktu preferensi Anda.",
      fieldErrors,
    };
  }

  const dateCheck = validateDeliveryPreferenceDate(
    parsed.data.date,
    input.etaDaysMin ?? 1
  );
  if (!dateCheck.valid) {
    return {
      success: false,
      message: dateCheck.reason,
      fieldErrors: { date: dateCheck.reason },
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      message: "Silakan masuk terlebih dahulu untuk mengatur jadwal pengantaran.",
    };
  }

  const { data, error } = await supabase.rpc("set_delivery_preference", {
    p_order_id: parsed.data.orderId,
    p_date: parsed.data.date,
    p_window: parsed.data.window,
  } as never);

  if (error || !data) {
    return {
      success: false,
      message:
        error?.message || "Gagal menyimpan preferensi jadwal pengantaran.",
    };
  }

  revalidatePath(`/akun/pesanan/${parsed.data.orderId}`);
  revalidatePath(`/checkout/${parsed.data.orderId}/pembayaran`);
  revalidatePath("/akun/pesanan");

  return {
    success: true,
    preferredDate: parsed.data.date,
    preferredWindow: parsed.data.window,
  };
}
