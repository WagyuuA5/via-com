"use server";

import { revalidateAdminPath } from "./revalidate";

import { randomUUID } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { verifyFileMagicBytes } from "@/lib/security/magic-bytes";
import { createClient } from "@/lib/supabase/server";
import { mapAdminDbError } from "./errors";
import { AdminAuthError, requireAdmin } from "./guard";
import {
  categoryFormSchema,
  productFormSchema,
  stockAdjustSchema,
  validateProductImageFile,
  validateSettingValueByKey,
  type CategoryFormInput,
  type ProductFormInput,
  type StockAdjustInput,
} from "./schemas";
import type { AdminActionResult } from "./types";

function revalidateCatalogPages(slug?: string) {
  revalidatePath("/");
  revalidatePath("/[locale]", "page");
  revalidatePath("/sewa");
  revalidatePath("/[locale]/sewa", "page");
  revalidatePath("/beli");
  revalidatePath("/[locale]/beli", "page");
  revalidatePath("/sitemap.xml");
  revalidateAdminPath("/");
  revalidateAdminPath("/produk");
  revalidateAdminPath("/kategori");
  if (slug) {
    revalidatePath(`/sewa/${slug}`);
    revalidatePath(`/id/sewa/${slug}`);
    revalidatePath(`/en/sewa/${slug}`);
    revalidatePath(`/beli/${slug}`);
    revalidatePath(`/id/beli/${slug}`);
    revalidatePath(`/en/beli/${slug}`);
  }
}

export async function adminUpsertCategoryAction(
  input: CategoryFormInput
): Promise<AdminActionResult<{ id: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const parsed = categoryFormSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0] ?? "form");
      if (!fieldErrors[k]) fieldErrors[k] = issue.message;
    }
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Periksa data kategori.",
      fieldErrors,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_upsert_category", {
    p_id: parsed.data.id ?? null,
    p_name: parsed.data.name,
    p_slug: parsed.data.slug,
    p_parent_id: parsed.data.parentId ?? null,
    p_sort_order: parsed.data.sortOrder,
    p_is_active: parsed.data.isActive,
  } as never);

  if (error || !data) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  const savedId = (data as unknown as { id: string }).id;
  if (parsed.data.nameEn !== undefined) {
    await supabase.rpc("admin_set_category_name_en", {
      p_id: savedId,
      p_name_en: parsed.data.nameEn.trim() || null,
    } as never);
  }

  revalidateCatalogPages();
  return {
    ok: true,
    data: { id: savedId },
    message: "Kategori berhasil disimpan.",
  };
}

export async function adminDeleteCategoryAction(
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
  const { error } = await supabase.rpc("admin_delete_category", {
    p_id: id,
  } as never);

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateCatalogPages();
  return { ok: true, data: null, message: "Kategori berhasil dihapus." };
}

export async function adminUpsertProductAction(
  input: ProductFormInput
): Promise<AdminActionResult<{ id: string; slug: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const parsed = productFormSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0] ?? "form");
      if (!fieldErrors[k]) fieldErrors[k] = issue.message;
    }
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Periksa data produk Anda.",
      fieldErrors,
    };
  }

  const d = parsed.data;
  const specsObj: Record<string, string> = {};
  for (const s of d.specs) {
    if (s.key.trim() && s.value.trim()) {
      specsObj[s.key.trim()] = s.value.trim();
    }
  }

  const payload = {
    id: d.id ?? null,
    name: d.name,
    name_en: d.nameEn?.trim() || null,
    slug: d.slug,
    brand: d.brand,
    category_id: d.categoryId ?? null,
    description: d.description || null,
    description_en: d.descriptionEn?.trim() || null,
    specs: specsObj,
    images: d.images,
    is_for_sale: d.isForSale,
    sale_price: d.isForSale ? d.salePrice : null,
    stock_sale: d.stockSale,
    is_for_rent: d.isForRent,
    price_per_day: d.pricePerDay,
    price_per_month: d.pricePerMonth,
    min_qty: d.minQty,
    min_duration_days: d.minDurationDays,
    stock_total: d.stockTotal,
    stock_available: d.stockAvailable,
    is_active: d.isActive,
  };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_upsert_product", {
    p: payload,
  } as never);

  if (error || !data) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  const saved = data as unknown as { id: string; slug: string };
  revalidateCatalogPages(saved.slug);
  revalidateAdminPath(`/produk/${saved.id}`);

  return {
    ok: true,
    data: { id: saved.id, slug: saved.slug },
    message: "Produk berhasil disimpan.",
  };
}

export async function adminDeleteProductAction(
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
  const { error } = await supabase.rpc("admin_delete_product", {
    p_id: id,
  } as never);

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateCatalogPages();
  return { ok: true, data: null, message: "Produk berhasil dihapus." };
}

export async function adminUploadProductImagesAction(
  productId: string,
  formData: FormData
): Promise<AdminActionResult<{ urls: string[] }>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const files = formData
    .getAll("files")
    .filter((v): v is File => v instanceof File);

  if (files.length === 0) {
    return { ok: false, error: "Pilih minimal 1 gambar." };
  }
  if (files.length > 8) {
    return { ok: false, error: "Maksimal 8 gambar per unggahan." };
  }

  const supabase = await createClient();
  const urls: string[] = [];

  for (const file of files) {
    const check = validateProductImageFile({
      name: file.name,
      size: file.size,
      type: file.type,
    });
    if (!check.valid) {
      return { ok: false, error: check.message };
    }

    const storagePath = `products/${productId}/${randomUUID()}${check.extension}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    if (!verifyFileMagicBytes(buffer, file.type)) {
      return {
        ok: false,
        error: "Isi berkas tidak cocok dengan format gambar yang diizinkan.",
      };
    }

    const { error: uploadErr } = await supabase.storage
      .from("product-images")
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      return { ok: false, error: mapAdminDbError(uploadErr) };
    }

    const { data: pub } = supabase.storage
      .from("product-images")
      .getPublicUrl(storagePath);
    urls.push(pub.publicUrl);
  }

  return { ok: true, data: { urls } };
}

export async function adminDeleteProductImageAction(
  publicUrl: string
): Promise<AdminActionResult<null>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const marker = "/storage/v1/object/public/product-images/";
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) {
    return { ok: true, data: null };
  }

  const objectPath = publicUrl.slice(idx + marker.length);
  if (!objectPath || objectPath.includes("..")) {
    return { ok: false, error: "Path gambar tidak valid." };
  }

  const supabase = await createClient();
  const { error } = await supabase.storage
    .from("product-images")
    .remove([objectPath]);

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  return { ok: true, data: null };
}

export async function adminAdjustStockAction(
  input: StockAdjustInput
): Promise<AdminActionResult<{ newStock: number }>> {
  try {
    await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const parsed = stockAdjustSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Periksa data penyesuaian stok.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_adjust_stock", {
    p_product_id: parsed.data.productId,
    p_kind: parsed.data.kind,
    p_delta: parsed.data.delta,
    p_reason: parsed.data.reason,
  } as never);

  if (error || !data) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  const res = data as unknown as { new_stock: number };
  revalidateCatalogPages();
  revalidateAdminPath(`/produk/${parsed.data.productId}`);
  revalidateAdminPath(`/produk/${parsed.data.productId}/stok`);

  return {
    ok: true,
    data: { newStock: res.new_stock },
    message: "Stok berhasil disesuaikan dan dicatat di riwayat.",
  };
}

export async function adminSetSettingAction(input: {
  key: string;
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

  const check = validateSettingValueByKey(input.key, input.value);
  if (!check.ok) {
    return { ok: false, error: check.error };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_setting", {
    p_key: input.key,
    p_value: check.data,
  } as never);

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateTag("app-settings");
  revalidatePath("/[locale]", "layout");
  revalidateAdminPath("/pengaturan");
  revalidateAdminPath("/");
  revalidatePath("/");
  revalidatePath("/kontak");
  revalidatePath("/tentang");

  return {
    ok: true,
    data: null,
    message: "Pengaturan berhasil disimpan dan dipublikasikan.",
  };
}

export async function adminUnenrollTotpAction(
  factorId: string
): Promise<AdminActionResult<null>> {
  let ctx: Awaited<ReturnType<typeof requireAdmin>>;
  try {
    ctx = await requireAdmin({ mode: "throw" });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AdminAuthError ? err.message : "Akses ditolak.",
    };
  }

  const cleanId = factorId?.trim();
  if (!cleanId) {
    return { ok: false, error: "ID faktor MFA tidak valid." };
  }

  const supabase = await createClient();
  const { data: factorsData, error: listErr } =
    await supabase.auth.mfa.listFactors();
  if (listErr) {
    return { ok: false, error: listErr.message };
  }

  const verifiedFactors = (factorsData?.totp ?? []).filter(
    (f) => f.status === "verified"
  );
  if (
    ctx.mfaRequired &&
    verifiedFactors.some((f) => f.id === cleanId) &&
    verifiedFactors.length <= 1
  ) {
    return {
      ok: false,
      error:
        "Faktor TOTP terakhir tidak dapat dihapus selama kebijakan admin_mfa_required aktif.",
    };
  }

  const { error: unenrollErr } = await supabase.auth.mfa.unenroll({
    factorId: cleanId,
  });
  if (unenrollErr) {
    return { ok: false, error: unenrollErr.message };
  }

  revalidateAdminPath("/keamanan");
  return { ok: true, data: null, message: "Faktor TOTP telah dihapus." };
}
