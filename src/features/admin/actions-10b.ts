"use server";

import { revalidatePath } from "next/cache";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { AdminAuthError, requireAdmin } from "./guard";
import type { AdminActionResult } from "./types";

function fail(err: unknown): AdminActionResult<never> {
  if (err instanceof AdminAuthError) {
    return { ok: false, error: err.message };
  }
  const msg =
    err && typeof err === "object" && "message" in err
      ? String((err as { message?: unknown }).message)
      : "Operasi gagal diproses.";
  return { ok: false, error: msg };
}

export async function adminRetryEmailAction(
  emailId: string
): Promise<AdminActionResult<{ id: string; status: string }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_retry_email" as never, {
      p_id: emailId,
    } as never);
    if (error) return fail(error);
    const row = data as unknown as { id: string; status: string };
    revalidatePath("/admin/email");
    return { ok: true, data: { id: row.id, status: row.status } };
  } catch (err) {
    return fail(err);
  }
}

export async function adminFinalizeAuthAnonymizationAction(
  userId: string
): Promise<AdminActionResult<{ email: string; alreadyFinalized: boolean }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const supabase = await createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      return { ok: false, error: "Sesi admin tidak ditemukan." };
    }

    const fnUrl = `${env.supabaseUrl.replace(/\/+$/, "")}/functions/v1/admin-user-actions`;
    const res = await fetch(fnUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
        apikey: env.supabaseAnonKey,
      },
      body: JSON.stringify({
        action: "finalize_anonymization",
        userId,
      }),
      cache: "no-store",
    });

    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      email?: string;
      alreadyFinalized?: boolean;
      error?: string;
    };

    if (!res.ok || !json.ok) {
      return {
        ok: false,
        error: json.error ?? `Gagal memfinalisasi akun auth (HTTP ${res.status}).`,
      };
    }

    revalidatePath("/admin/privasi");
    revalidatePath("/admin/pengguna");
    return {
      ok: true,
      data: {
        email: json.email ?? "",
        alreadyFinalized: Boolean(json.alreadyFinalized),
      },
    };
  } catch (err) {
    return fail(err);
  }
}

export interface OrphanFileRow {
  object_path: string;
  size_bytes: number;
  age_hours: number;
  created_at: string;
}

export async function adminListOrphanFilesAction(
  bucket: string,
  minAgeHours = 24
): Promise<AdminActionResult<OrphanFileRow[]>> {
  try {
    await requireAdmin({ mode: "throw" });
    const supabase = await createClient();
    const { data, error } = await supabase.rpc(
      "admin_list_orphan_files" as never,
      {
        p_bucket: bucket,
        p_min_age_hours: minAgeHours,
      } as never
    );
    if (error) return fail(error);
    return { ok: true, data: (data ?? []) as unknown as OrphanFileRow[] };
  } catch (err) {
    return fail(err);
  }
}

export async function adminDeleteOrphanFilesAction(
  bucket: string,
  paths: string[]
): Promise<AdminActionResult<{ removedCount: number }>> {
  try {
    await requireAdmin({ mode: "throw" });
    const allowedBuckets = new Set([
      "product-images",
      "blog-images",
      "rfq-documents",
      "service-photos",
      "payment-proofs",
    ]);
    if (!allowedBuckets.has(bucket)) {
      return { ok: false, error: "Bucket tidak valid." };
    }
    const cleanPaths = paths
      .map((p) => p.trim())
      .filter((p) => p.length > 0 && !p.includes(".."))
      .slice(0, 50);

    if (cleanPaths.length === 0) {
      return { ok: false, error: "Pilih minimal 1 berkas untuk dihapus." };
    }

    const supabase = await createClient();
    const { error } = await supabase.storage.from(bucket).remove(cleanPaths);
    if (error) return fail(error);

    revalidatePath("/admin/sistem/berkas");
    return { ok: true, data: { removedCount: cleanPaths.length } };
  } catch (err) {
    return fail(err);
  }
}

export interface DemoPurgeResult {
  dry_run: boolean;
  warranties_deleted: number;
  warranties_voided: number;
  posts_deleted: number;
  products_deleted: number;
  products_deactivated: number;
}

export async function adminPurgeDemoDataAction(
  dryRun: boolean,
  confirmPhrase: string
): Promise<AdminActionResult<DemoPurgeResult>> {
  try {
    await requireAdmin({ mode: "throw" });
    const supabase = await createClient();
    const { data, error } = await supabase.rpc(
      "admin_purge_demo_data" as never,
      {
        p_dry_run: dryRun,
        p_confirm_phrase: confirmPhrase,
      } as never
    );
    if (error) return fail(error);
    if (!dryRun) {
      revalidatePath("/admin/peluncuran");
      revalidatePath("/admin/produk");
      revalidatePath("/admin/blog");
      revalidatePath("/admin/garansi");
    }
    return { ok: true, data: data as unknown as DemoPurgeResult };
  } catch (err) {
    return fail(err);
  }
}
