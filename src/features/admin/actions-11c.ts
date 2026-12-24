"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { verifyFileMagicBytes } from "@/lib/security/magic-bytes";
import { createClient } from "@/lib/supabase/server";
import { mapAdminDbError } from "./errors";
import { AdminAuthError, requireAdmin } from "./guard";
import { revalidateAdminPath } from "./revalidate";
import {
  announcementBarSchema,
  clientLogoFormSchema,
  faqFormSchema,
  homeHeroSchema,
  productFeaturedSchema,
  sanitizePlainContentText,
  testimonialFormSchema,
  validateSiteAssetFile,
  type ContentLocale,
  type SiteContentKey,
} from "./schemas-11c";
import type { AdminActionResult } from "./types";

function revalidatePublicContent() {
  revalidateTag("site-content");
  revalidatePath("/[locale]", "layout");
  revalidatePath("/");
  revalidatePath("/en");
  revalidateAdminPath("/konten");
}

export async function adminUpsertContentBlockAction(input: {
  key: SiteContentKey;
  locale: ContentLocale;
  value: unknown;
}): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  let validatedValue: unknown;
  if (input.key === "home_hero") {
    const parsed = homeHeroSchema.safeParse(input.value);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Data hero tidak valid.",
      };
    }
    validatedValue = {
      ...parsed.data,
      headline: sanitizePlainContentText(parsed.data.headline),
      subheadline: sanitizePlainContentText(parsed.data.subheadline),
      primary_cta_label: sanitizePlainContentText(parsed.data.primary_cta_label),
      secondary_cta_label: sanitizePlainContentText(parsed.data.secondary_cta_label),
    };
  } else if (input.key === "announcement_bar") {
    const parsed = announcementBarSchema.safeParse(input.value);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Data banner tidak valid.",
      };
    }
    validatedValue = {
      ...parsed.data,
      text: sanitizePlainContentText(parsed.data.text),
      starts_at: parsed.data.starts_at || null,
      ends_at: parsed.data.ends_at || null,
    };
  } else {
    return { ok: false, error: "Kunci blok konten tidak diizinkan." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc(
    "admin_upsert_site_content_block" as never,
    {
      p_key: input.key,
      p_locale: input.locale,
      p_value: validatedValue,
    } as never
  );
  if (error) return { ok: false, error: mapAdminDbError(error) };

  revalidatePublicContent();
  return { ok: true, data: null, message: "Konten situs berhasil disimpan." };
}

export async function adminUpsertFaqAction(
  input: unknown
): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const parsed = faqFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data FAQ tidak valid.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc(
    "admin_upsert_faq" as never,
    {
      p_id: d.id ?? null,
      p_group_key: d.groupKey,
      p_locale: d.locale,
      p_question: sanitizePlainContentText(d.question),
      p_answer: sanitizePlainContentText(d.answer),
      p_sort_order: d.sortOrder,
      p_is_active: d.isActive,
    } as never
  );
  if (error) return { ok: false, error: mapAdminDbError(error) };

  revalidatePublicContent();
  return { ok: true, data: null, message: "FAQ berhasil disimpan." };
}

export async function adminArchiveFaqAction(
  id: string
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
  const { error } = await supabase.rpc(
    "admin_archive_faq" as never,
    { p_id: id } as never
  );
  if (error) return { ok: false, error: mapAdminDbError(error) };

  revalidatePublicContent();
  return { ok: true, data: null, message: "FAQ berhasil dihapus/diarsipkan." };
}

export async function adminUploadSiteAssetAction(
  formData: FormData
): Promise<AdminActionResult<{ path: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { ok: false, error: "File gambar tidak ditemukan." };
  }

  const check = validateSiteAssetFile({
    name: file.name,
    size: file.size,
    type: file.type,
  });
  if (!check.ok) return { ok: false, error: check.error };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const magicOk = verifyFileMagicBytes(bytes, file.type);
  if (!magicOk) {
    return {
      ok: false,
      error: "Signature (magic bytes) file gambar tidak sesuai format PNG/JPG/WebP.",
    };
  }

  const folder = String(formData.get("folder") ?? "logos").replace(
    /[^a-z0-9_-]/gi,
    ""
  );
  const storagePath = `${folder || "logos"}/${randomUUID()}.${check.ext}`;

  const supabase = await createClient();
  const { error } = await supabase.storage
    .from("site-assets")
    .upload(storagePath, bytes, {
      contentType: file.type,
      upsert: false,
    });
  if (error) return { ok: false, error: error.message };

  return { ok: true, data: { path: storagePath }, message: "Gambar berhasil diunggah." };
}

export async function adminUpsertClientLogoAction(
  input: unknown
): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const parsed = clientLogoFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data logo klien tidak valid.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc(
    "admin_upsert_client_logo" as never,
    {
      p_id: d.id ?? null,
      p_name: sanitizePlainContentText(d.name),
      p_logo_path: d.logoPath,
      p_url: d.url || null,
      p_sort_order: d.sortOrder,
      p_is_active: d.isActive,
    } as never
  );
  if (error) return { ok: false, error: mapAdminDbError(error) };

  revalidatePublicContent();
  return { ok: true, data: null, message: "Logo klien berhasil disimpan." };
}

export async function adminArchiveClientLogoAction(
  id: string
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
  const { error } = await supabase.rpc(
    "admin_archive_client_logo" as never,
    { p_id: id } as never
  );
  if (error) return { ok: false, error: mapAdminDbError(error) };

  revalidatePublicContent();
  return { ok: true, data: null, message: "Logo klien berhasil dihapus." };
}

export async function adminUpsertTestimonialAction(
  input: unknown
): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const parsed = testimonialFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data testimoni tidak valid.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc(
    "admin_upsert_testimonial" as never,
    {
      p_id: d.id ?? null,
      p_locale: d.locale,
      p_quote: sanitizePlainContentText(d.quote),
      p_author_name: sanitizePlainContentText(d.authorName),
      p_author_role: sanitizePlainContentText(d.authorRole),
      p_company: sanitizePlainContentText(d.company),
      p_sort_order: d.sortOrder,
      p_is_active: d.isActive,
      p_consent_confirmed: d.consentConfirmed,
    } as never
  );
  if (error) return { ok: false, error: mapAdminDbError(error) };

  revalidatePublicContent();
  return { ok: true, data: null, message: "Testimoni berhasil disimpan." };
}

export async function adminArchiveTestimonialAction(
  id: string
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
  const { error } = await supabase.rpc(
    "admin_archive_testimonial" as never,
    { p_id: id } as never
  );
  if (error) return { ok: false, error: mapAdminDbError(error) };

  revalidatePublicContent();
  return { ok: true, data: null, message: "Testimoni berhasil dihapus." };
}

export async function adminSetProductFeaturedAction(
  input: unknown
): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const parsed = productFeaturedSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data produk unggulan tidak valid.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc(
    "admin_set_product_featured" as never,
    {
      p_product_id: d.productId,
      p_is_featured: d.isFeatured,
      p_featured_order: d.isFeatured ? d.featuredOrder : null,
    } as never
  );
  if (error) return { ok: false, error: mapAdminDbError(error) };

  revalidatePublicContent();
  return { ok: true, data: null, message: "Status produk unggulan diperbarui." };
}

const moderateReviewSchema = z.object({
  reviewId: z.string().uuid(),
  action: z.enum(["approve", "reject", "hide", "feature", "reply"]),
  rejectionReason: z
    .enum(["spam", "kata_kasar", "data_pribadi", "tidak_relevan"])
    .optional()
    .nullable(),
  adminReply: z.string().trim().max(600).optional().nullable(),
  isFeatured: z.boolean().optional().nullable(),
});

export async function adminModerateReviewAction(
  input: unknown
): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const parsed = moderateReviewSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data moderasi ulasan tidak valid.",
    };
  }

  const d = parsed.data;
  if (d.action === "reject" && !d.rejectionReason) {
    return {
      ok: false,
      error: "Alasan penolakan wajib dipilih (spam, kata kasar, data pribadi, atau tidak relevan).",
    };
  }
  if (d.action === "reply" && (!d.adminReply || d.adminReply.trim().length === 0)) {
    return { ok: false, error: "Balasan admin wajib diisi." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc(
    "admin_moderate_review" as never,
    {
      p_review_id: d.reviewId,
      p_action: d.action,
      p_rejection_reason: d.rejectionReason ?? null,
      p_admin_reply: d.adminReply ?? null,
      p_is_featured: d.isFeatured ?? null,
    } as never
  );

  if (error) return { ok: false, error: mapAdminDbError(error) };

  revalidatePublicContent();
  revalidatePath("/ulasan");
  revalidatePath("/en/ulasan");
  revalidatePath("/klien");
  revalidatePath("/en/klien");
  revalidatePath("/admin/ulasan");

  const labelMap: Record<typeof d.action, string> = {
    approve: "Ulasan disetujui dan tayang di situs.",
    reject: "Ulasan ditolak beserta alasan.",
    hide: "Ulasan disembunyikan dari publik.",
    feature: d.isFeatured
      ? "Ulasan disorot ke beranda."
      : "Sorotan beranda untuk ulasan dihapus.",
    reply: "Balasan admin berhasil disimpan.",
  };

  return { ok: true, data: null, message: labelMap[d.action] };
}
