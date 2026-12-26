"use server";

import { revalidateAdminPath } from "./revalidate";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { verifyFileMagicBytes } from "@/lib/security/magic-bytes";
import { adminOrigin } from "@/lib/surface";
import { createClient } from "@/lib/supabase/server";
import { AdminAuthError, requireAdmin } from "./guard";
import { buildCsvDocument } from "./csv";
import { mapAdminDbError } from "./errors";
import {
  ALLOWED_BLOG_IMAGE_MIME,
  MAX_BLOG_IMAGE_BYTES,
  postUpsertSchema,
  reportRangeSchema,
  serviceEstimateSchema,
  type TicketStatus,
} from "./schemas-9c";
import type { AdminActionResult } from "./types";

function fail(err: unknown): AdminActionResult<never> {
  if (err instanceof AdminAuthError) {
    return { ok: false, error: err.message };
  }
  return {
    ok: false,
    error: mapAdminDbError(err as { code?: string; message?: string } | null),
  };
}

// ============================================================================
// 1. SERVIS
// ============================================================================

export async function adminSetTicketStatusAction(input: {
  ticketId: string;
  toStatus: TicketStatus;
  note?: string | null;
}): Promise<AdminActionResult<{ status: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_set_ticket_status", {
      p_ticket_id: input.ticketId,
      p_to_status: input.toStatus,
      p_note: input.note?.trim() || null,
    } as never);
    if (error) return fail(error);
    const saved = data as unknown as { status: string };
    revalidateAdminPath("/servis");
    revalidateAdminPath(`/servis/${input.ticketId}`);
    revalidateAdminPath("/");
    return { ok: true, data: { status: saved.status } };
  } catch (err) {
    return fail(err);
  }
}

export async function adminReplyTicketAction(input: {
  ticketId: string;
  message: string;
  isInternal?: boolean;
}): Promise<AdminActionResult<{ id: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const msg = input.message.trim();
    if (!msg || msg.length > 2000) {
      return { ok: false, error: "Pesan harus 1 sampai 2000 karakter." };
    }
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_reply_ticket", {
      p_ticket_id: input.ticketId,
      p_message: msg,
      p_is_internal: Boolean(input.isInternal),
    } as never);
    if (error) return fail(error);
    const saved = data as unknown as { id: string };
    revalidateAdminPath(`/servis/${input.ticketId}`);
    return { ok: true, data: { id: saved.id } };
  } catch (err) {
    return fail(err);
  }
}

export async function adminProposeEstimateAction(input: {
  ticketId: string;
  amount: number;
  note?: string | null;
  validUntil?: string | null;
}): Promise<AdminActionResult<{ estimateStatus: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const parsed = serviceEstimateSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Data estimasi tidak valid.",
      };
    }
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_propose_estimate", {
      p_ticket_id: parsed.data.ticketId,
      p_amount: parsed.data.amount,
      p_note: parsed.data.note || null,
      p_valid_until: parsed.data.validUntil || null,
    } as never);
    if (error) return fail(error);
    const saved = data as unknown as { estimate_status: string };
    revalidateAdminPath(`/servis/${parsed.data.ticketId}`);
    revalidateAdminPath("/servis");
    return { ok: true, data: { estimateStatus: saved.estimate_status } };
  } catch (err) {
    return fail(err);
  }
}

// ============================================================================
// 2. GARANSI
// ============================================================================

export async function adminRegisterOrderWarrantiesAction(input: {
  orderId: string;
  units: { order_item_id: string; serial_number: string; months?: number | null }[];
}): Promise<AdminActionResult<{ count: number }>> {
  try {
    await requireAdmin({ mode: "throw" });
    if (!input.units || input.units.length === 0) {
      return { ok: false, error: "Minimal satu unit nomor seri wajib diisi." };
    }
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_register_order_warranties", {
      p_order_id: input.orderId,
      p_units: input.units,
    } as never);
    if (error) return fail(error);
    const rows = (data as unknown as unknown[]) ?? [];
    revalidateAdminPath(`/pesanan/${input.orderId}`);
    revalidateAdminPath("/garansi");
    revalidateAdminPath("/");
    return { ok: true, data: { count: Array.isArray(rows) ? rows.length : 0 } };
  } catch (err) {
    return fail(err);
  }
}

export async function adminSetWarrantyStatusAction(input: {
  warrantyId: string;
  status: "active" | "expired" | "claimed" | "void";
  reason: string;
}): Promise<AdminActionResult<{ status: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_set_warranty_status", {
      p_warranty_id: input.warrantyId,
      p_status: input.status,
      p_reason: input.reason.trim(),
    } as never);
    if (error) return fail(error);
    const saved = data as unknown as { status: string };
    revalidateAdminPath("/garansi");
    revalidateAdminPath("/");
    return { ok: true, data: { status: saved.status } };
  } catch (err) {
    return fail(err);
  }
}

export async function adminExtendWarrantyAction(input: {
  warrantyId: string;
  newEndDate: string;
  reason: string;
}): Promise<AdminActionResult<{ endDate: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_extend_warranty", {
      p_warranty_id: input.warrantyId,
      p_new_end_date: input.newEndDate,
      p_reason: input.reason.trim(),
    } as never);
    if (error) return fail(error);
    const saved = data as unknown as { end_date: string };
    revalidateAdminPath("/garansi");
    revalidateAdminPath("/");
    return { ok: true, data: { endDate: saved.end_date } };
  } catch (err) {
    return fail(err);
  }
}

// ============================================================================
// 3. PESAN KONTAK
// ============================================================================

export async function adminSetMessageStatusAction(input: {
  id: string;
  status: "new" | "read" | "archived" | "spam";
}): Promise<AdminActionResult<{ status: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_set_message_status", {
      p_id: input.id,
      p_status: input.status,
    } as never);
    if (error) return fail(error);
    const saved = data as unknown as { status: string };
    revalidateAdminPath("/pesan");
    revalidateAdminPath("/");
    return { ok: true, data: { status: saved.status } };
  } catch (err) {
    return fail(err);
  }
}

// ============================================================================
// 4. PRIVASI (UU PDP)
// ============================================================================

export async function adminHandlePrivacyRequestAction(input: {
  id: string;
  status: "in_review" | "done" | "rejected";
  note?: string | null;
}): Promise<AdminActionResult<{ status: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_handle_privacy_request", {
      p_id: input.id,
      p_status: input.status,
      p_note: input.note?.trim() || null,
    } as never);
    if (error) return fail(error);
    const saved = data as unknown as { status: string };
    revalidateAdminPath("/privasi");
    revalidateAdminPath("/");
    return { ok: true, data: { status: saved.status } };
  } catch (err) {
    return fail(err);
  }
}

export async function adminExportUserDataAction(
  requestId: string,
): Promise<AdminActionResult<{ filename: string; json: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_export_user_data", {
      p_request_id: requestId,
    } as never);
    if (error) return fail(error);
    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Jakarta",
    });
    return {
      ok: true,
      data: {
        filename: `vcom-data-export-${requestId.slice(0, 8)}-${today}.json`,
        json: JSON.stringify(data, null, 2),
      },
    };
  } catch (err) {
    return fail(err);
  }
}

export async function adminAnonymizeUserAction(input: {
  requestId: string;
  confirmPhrase: string;
  dryRun: boolean;
}): Promise<AdminActionResult<Record<string, unknown>>> {
  try {
    await requireAdmin({ mode: "throw" });
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_anonymize_user", {
      p_request_id: input.requestId,
      p_confirm_phrase: input.confirmPhrase,
      p_dry_run: input.dryRun,
    } as never);
    if (error) return fail(error);

    const payload = (data ?? {}) as Record<string, unknown>;
    if (!input.dryRun && payload.storage_to_remove) {
      const st = payload.storage_to_remove as {
        service_photos?: string[];
        rfq_documents?: string[];
      };
      if (st.service_photos && st.service_photos.length > 0) {
        await supabase.storage.from("service-photos").remove(st.service_photos);
      }
      if (st.rfq_documents && st.rfq_documents.length > 0) {
        await supabase.storage.from("rfq-attachments").remove(st.rfq_documents);
      }
    }

    if (!input.dryRun) {
      revalidateAdminPath("/privasi");
      revalidateAdminPath("/pengguna");
    }
    return { ok: true, data: payload };
  } catch (err) {
    return fail(err);
  }
}

// ============================================================================
// 5. BLOG CMS
// ============================================================================

export async function adminUpsertPostAction(input: {
  id?: string | null;
  locale: "id" | "en";
  slug: string;
  title: string;
  excerpt: string;
  content_md: string;
  cover_image?: string | null;
  tags?: string[];
  status: "draft" | "published";
  published_at?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
}): Promise<AdminActionResult<{ id: string; slug: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const parsed = postUpsertSchema.safeParse({
      ...input,
      tags: input.tags ?? [],
    });
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Data artikel tidak valid.",
      };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_upsert_post", {
      p: parsed.data,
    } as never);
    if (error) return fail(error);
    const saved = data as unknown as { id: string; slug: string; locale: string };

    revalidateAdminPath("/blog");
    revalidatePath("/id/blog");
    revalidatePath("/en/blog");
    revalidatePath(`/${saved.locale}/blog/${saved.slug}`);
    revalidatePath("/sitemap.xml");
    return { ok: true, data: { id: saved.id, slug: saved.slug } };
  } catch (err) {
    return fail(err);
  }
}

export async function adminDeletePostAction(
  id: string,
): Promise<AdminActionResult<{ deleted: boolean }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_remove_post", { p_id: id } as never);
    if (error) return fail(error);
    revalidateAdminPath("/blog");
    revalidatePath("/id/blog");
    revalidatePath("/en/blog");
    revalidatePath("/sitemap.xml");
    return { ok: true, data: { deleted: true } };
  } catch (err) {
    return fail(err);
  }
}

export async function adminUploadBlogImageAction(
  formData: FormData,
): Promise<AdminActionResult<{ url: string; path: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return { ok: false, error: "Berkas gambar tidak ditemukan." };
    }
    if (!ALLOWED_BLOG_IMAGE_MIME.has(file.type)) {
      return {
        ok: false,
        error: "Format gambar harus JPG, PNG, WebP, atau AVIF.",
      };
    }
    if (file.size <= 0 || file.size > MAX_BLOG_IMAGE_BYTES) {
      return { ok: false, error: "Ukuran gambar maksimal 5 MB." };
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    if (!verifyFileMagicBytes(buffer, file.type)) {
      return {
        ok: false,
        error: "Isi berkas tidak cocok dengan format gambar yang diizinkan.",
      };
    }
    const ext = file.type.split("/")[1]?.replace("jpeg", "jpg") || "webp";
    const filePath = `posts/${crypto.randomUUID()}.${ext}`;
    const supabase = await createClient();
    const { error } = await supabase.storage
      .from("blog-images")
      .upload(filePath, buffer, { contentType: file.type, upsert: false });
    if (error) return fail(error);

    const { data: pub } = supabase.storage
      .from("blog-images")
      .getPublicUrl(filePath);
    return { ok: true, data: { url: pub.publicUrl, path: filePath } };
  } catch (err) {
    return fail(err);
  }
}

export async function adminDeleteBlogImageAction(
  storagePath: string,
): Promise<AdminActionResult<{ removed: boolean }>> {
  try {
    await requireAdmin({ mode: "throw" });
    if (!storagePath.startsWith("posts/")) {
      return { ok: false, error: "Path gambar blog tidak valid." };
    }
    const supabase = await createClient();
    const { error } = await supabase.storage
      .from("blog-images")
      .remove([storagePath]);
    if (error) return fail(error);
    return { ok: true, data: { removed: true } };
  } catch (err) {
    return fail(err);
  }
}

// ============================================================================
// 6. PENGGUNA & PERAN
// ============================================================================

export async function adminSetUserRoleAction(input: {
  userId: string;
  role: "user" | "admin";
  reason: string;
}): Promise<AdminActionResult<{ role: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_set_user_role", {
      p_user_id: input.userId,
      p_role: input.role,
      p_reason: input.reason.trim(),
    } as never);
    if (error) return fail(error);
    const saved = data as unknown as { role: string };
    revalidateAdminPath("/pengguna");
    revalidateAdminPath(`/pengguna/${input.userId}`);
    return { ok: true, data: { role: saved.role } };
  } catch (err) {
    return fail(err);
  }
}

export async function adminCreateInvitationAction(
  email: string,
): Promise<
  AdminActionResult<{
    id: string;
    email: string;
    inviteUrl: string;
    expiresAt: string;
  }>
> {
  try {
    const ctx = await requireAdmin({ mode: "throw" });
    if (ctx.aal !== "aal2") {
      return {
        ok: false,
        error:
          "Pembuatan undangan admin wajib sesi yang sudah diverifikasi MFA (AAL2).",
      };
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      return { ok: false, error: "Format email calon admin tidak valid." };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc(
      "admin_create_invitation" as never,
      { p_email: cleanEmail } as never,
    );
    if (error) return fail(error);

    const saved = data as unknown as {
      id: string;
      email: string;
      token: string;
      expires_at: string;
    };

    const inviteUrl = `${adminOrigin()}/daftar?token=${saved.token}`;
    revalidateAdminPath("/pengguna");
    return {
      ok: true,
      data: {
        id: saved.id,
        email: saved.email,
        inviteUrl,
        expiresAt: saved.expires_at,
      },
    };
  } catch (err) {
    return fail(err);
  }
}

export async function adminRevokeInvitationAction(
  invitationId: string,
): Promise<AdminActionResult<{ revoked: boolean }>> {
  try {
    const ctx = await requireAdmin({ mode: "throw" });
    if (ctx.aal !== "aal2") {
      return {
        ok: false,
        error:
          "Pembatalan undangan admin wajib sesi yang sudah diverifikasi MFA (AAL2).",
      };
    }

    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_revoke_invitation" as never, {
      p_invitation_id: invitationId,
    } as never);
    if (error) return fail(error);

    revalidateAdminPath("/pengguna");
    return { ok: true, data: { revoked: true } };
  } catch (err) {
    return fail(err);
  }
}

export async function adminGenerateMfaBackupCodesAction(): Promise<
  AdminActionResult<{ codes: string[] }>
> {
  try {
    const ctx = await requireAdmin({ mode: "throw" });
    if (ctx.aal !== "aal2") {
      return {
        ok: false,
        error: "Verifikasi MFA (AAL2) diperlukan untuk membuat kode cadangan.",
      };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc(
      "admin_generate_mfa_backup_codes" as never,
    );
    if (error) return fail(error);

    const payload = (data ?? {}) as { codes?: string[] };
    revalidateAdminPath("/keamanan");
    return { ok: true, data: { codes: payload.codes ?? [] } };
  } catch (err) {
    return fail(err);
  }
}

export async function adminVerifyMfaBackupCodeAction(
  code: string,
): Promise<AdminActionResult<{ remaining: number }>> {
  try {
    await requireAdmin({ allowAal1ForMfaPage: true, mode: "throw" });
    const supabase = await createClient();
    const { data, error } = await supabase.rpc(
      "admin_verify_mfa_backup_code" as never,
      { p_code: code } as never,
    );
    if (error) return fail(error);

    const payload = (data ?? {}) as {
      ok?: boolean;
      code?: string;
      remaining?: number;
    };
    if (payload.ok !== true) {
      const msg =
        payload.code === "rate_limited"
          ? "Terlalu banyak percobaan kode cadangan. Coba lagi dalam 15 menit."
          : "Kode cadangan tidak cocok atau sudah pernah dipakai.";
      return { ok: false, error: msg };
    }

    revalidateAdminPath("/keamanan");
    return { ok: true, data: { remaining: Number(payload.remaining ?? 0) } };
  } catch (err) {
    return fail(err);
  }
}

// ============================================================================
// 7. EKSPOR CSV LAPORAN
// ============================================================================

export async function adminExportReportCsvAction(input: {
  from: string;
  to: string;
}): Promise<AdminActionResult<{ filename: string; csv: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const parsed = reportRangeSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Rentang tanggal tidak valid.",
      };
    }
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_report_top_products", {
      p_from: parsed.data.from,
      p_to: parsed.data.to,
      p_limit: 50,
    } as never);
    if (error) return fail(error);
    const items = (data as unknown as Array<{ name: string; units_sold: number; revenue: number }>) ?? [];

    const headers = ["Produk", "Unit Terjual", "Pendapatan (IDR)"];
    const rows = items.map((r) => [
      r.name,
      String(r.units_sold),
      String(r.revenue),
    ]);
    return {
      ok: true,
      data: {
        filename: `vcom-laporan-produk-${parsed.data.from}_${parsed.data.to}.csv`,
        csv: buildCsvDocument(headers, rows),
      },
    };
  } catch (err) {
    return fail(err);
  }
}
