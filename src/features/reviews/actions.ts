"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const serviceTypeEnum = z.enum([
  "sewa",
  "pembelian",
  "servis",
  "garansi",
  "pengantaran",
]);

const submitReviewSchema = z.object({
  serviceType: serviceTypeEnum,
  rating: z.coerce.number().int().min(1).max(5),
  content: z
    .string()
    .trim()
    .min(20, "Ulasan minimal 20 karakter.")
    .max(600, "Ulasan maksimal 600 karakter."),
  displayName: z
    .string()
    .trim()
    .min(2, "Nama tampil minimal 2 karakter.")
    .max(100, "Nama tampil maksimal 100 karakter."),
  authorRole: z.string().trim().max(100).optional().nullable(),
  company: z.string().trim().max(120).optional().nullable(),
  consent: z.literal(true, {
    message: "Persetujuan publikasi wajib dicentang.",
  }),
  productId: z.string().uuid().optional().nullable(),
  orderId: z.string().uuid().optional().nullable(),
  rfqId: z.string().uuid().optional().nullable(),
  ticketId: z.string().uuid().optional().nullable(),
});

const updateOwnReviewSchema = z.object({
  reviewId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  content: z
    .string()
    .trim()
    .min(20, "Ulasan minimal 20 karakter.")
    .max(600, "Ulasan maksimal 600 karakter."),
  displayName: z
    .string()
    .trim()
    .min(2, "Nama tampil minimal 2 karakter.")
    .max(100, "Nama tampil maksimal 100 karakter."),
  authorRole: z.string().trim().max(100).optional().nullable(),
  company: z.string().trim().max(120).optional().nullable(),
});

const deleteOwnReviewSchema = z.object({
  reviewId: z.string().uuid(),
});

export type ReviewActionResult<T = null> =
  | { ok: true; data: T; message: string }
  | { ok: false; error: string };

function revalidateReviewRoutes() {
  revalidatePath("/");
  revalidatePath("/en");
  revalidatePath("/ulasan");
  revalidatePath("/en/ulasan");
  revalidatePath("/klien");
  revalidatePath("/en/klien");
  revalidatePath("/admin/ulasan");
}

function mapReviewError(err: { message?: string } | null): string {
  const msg = err?.message ?? "Terjadi kesalahan saat memproses ulasan.";
  if (msg.includes("duplicate key") || msg.includes("uq_reviews_")) {
    return "Anda sudah mengirim ulasan untuk transaksi ini.";
  }
  return msg;
}

export async function submitReviewAction(
  input: unknown
): Promise<ReviewActionResult<{ id: string }>> {
  const parsed = submitReviewSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data ulasan tidak valid.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false,
      error: "Silakan masuk terlebih dahulu untuk menulis ulasan.",
    };
  }

  const d = parsed.data;
  const { data, error } = await supabase.rpc(
    "submit_review" as never,
    {
      p_service_type: d.serviceType,
      p_rating: d.rating,
      p_content: d.content,
      p_display_name: d.displayName,
      p_author_role: d.authorRole || null,
      p_company: d.company || null,
      p_consent: true,
      p_product_id: d.productId || null,
      p_order_id: d.orderId || null,
      p_rfq_id: d.rfqId || null,
      p_ticket_id: d.ticketId || null,
    } as never
  );

  if (error || typeof data !== "string") {
    return { ok: false, error: mapReviewError(error) };
  }

  revalidateReviewRoutes();
  return {
    ok: true,
    data: { id: data },
    message:
      "Terima kasih! Ulasan Anda telah dikirim dan sedang menunggu tinjauan admin.",
  };
}

export async function updateOwnReviewAction(
  input: unknown
): Promise<ReviewActionResult<null>> {
  const parsed = updateOwnReviewSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data ulasan tidak valid.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Silakan masuk terlebih dahulu." };
  }

  const d = parsed.data;
  const { error } = await supabase.rpc(
    "update_own_review" as never,
    {
      p_review_id: d.reviewId,
      p_rating: d.rating,
      p_content: d.content,
      p_display_name: d.displayName,
      p_author_role: d.authorRole || null,
      p_company: d.company || null,
    } as never
  );

  if (error) {
    return { ok: false, error: mapReviewError(error) };
  }

  revalidateReviewRoutes();
  return {
    ok: true,
    data: null,
    message: "Ulasan diperbarui dan dikirim ulang untuk tinjauan admin.",
  };
}

export async function deleteOwnReviewAction(
  input: unknown
): Promise<ReviewActionResult<null>> {
  const parsed = deleteOwnReviewSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "ID ulasan tidak valid." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Silakan masuk terlebih dahulu." };
  }

  const { error } = await supabase.rpc(
    "delete_own_review" as never,
    { p_review_id: parsed.data.reviewId } as never
  );

  if (error) {
    return { ok: false, error: mapReviewError(error) };
  }

  revalidateReviewRoutes();
  return {
    ok: true,
    data: null,
    message: "Ulasan Anda telah dihapus.",
  };
}
