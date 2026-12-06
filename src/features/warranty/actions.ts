"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getWarrantyHashSalt } from "@/lib/env";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { computeClientIpHash } from "./hash";
import {
  linkWarrantySchema,
  normalizeSerialNumber,
  warrantyLookupSchema,
} from "./schemas";
import type { LinkWarrantyResult, WarrantyCheckState } from "./types";

export async function checkWarrantyAction(input: {
  serialNumber: string;
  website?: string;
  turnstileToken?: string;
}): Promise<WarrantyCheckState> {
  const parsed = warrantyLookupSchema.safeParse(input);
  if (!parsed.success) {
    return { state: "not_found" };
  }

  // Honeypot anti-bot sederhana: bila field tersembunyi terisi, kembalikan not_found tanpa menyentuh DB
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return { state: "not_found" };
  }

  const hdrs = await headers();
  const forwarded =
    hdrs.get("x-forwarded-for") ?? hdrs.get("x-real-ip") ?? "unknown";

  const turnstile = await verifyTurnstileToken(input.turnstileToken, forwarded);
  if (!turnstile.ok) {
    return { state: "rate_limited" };
  }

  const serverSalt = getWarrantyHashSalt();
  const clientHash = computeClientIpHash(forwarded, serverSalt);

  const supabase = createPublicClient();
  const { data, error } = await supabase.rpc("check_warranty_by_serial", {
    p_serial: normalizeSerialNumber(parsed.data.serialNumber),
    p_client_hash: clientHash,
  } as never);

  if (error || !data) {
    return { state: "not_found" };
  }

  const res = data as unknown as {
    rate_limited?: boolean;
    found?: boolean;
    is_valid?: boolean;
    status?: string | null;
    end_date?: string | null;
  };

  if (res.rate_limited) {
    return { state: "rate_limited" };
  }

  if (!res.found || !res.end_date) {
    return { state: "not_found" };
  }

  if (res.is_valid && res.status === "active") {
    return { state: "active", endDate: res.end_date };
  }

  return { state: "expired", endDate: res.end_date };
}

export async function linkWarrantyAction(input: {
  serialNumber: string;
  orderNumber: string;
}): Promise<LinkWarrantyResult> {
  const parsed = linkWarrantySchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0] ?? "form");
      if (!fieldErrors[k]) fieldErrors[k] = issue.message;
    }
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ??
        "Periksa nomor seri dan nomor pesanan Anda.",
      fieldErrors,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      success: false,
      message: "Silakan masuk terlebih dahulu untuk menautkan garansi.",
    };
  }

  const { data, error } = await supabase.rpc("link_warranty_to_account", {
    p_serial: parsed.data.serialNumber,
    p_order_number: parsed.data.orderNumber,
  } as never);

  if (error || !data) {
    return {
      success: false,
      message:
        error?.message ??
        "Nomor seri atau nomor pesanan tidak cocok, atau pesanan belum selesai diantar.",
    };
  }

  const result = data as unknown as { warranty_id?: string };
  revalidatePath("/akun/garansi");
  revalidatePath("/servis/baru");

  return {
    success: true,
    warrantyId: result.warranty_id,
  };
}
