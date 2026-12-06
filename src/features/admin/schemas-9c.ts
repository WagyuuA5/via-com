import { z } from "zod";

export type TicketStatus =
  | "open"
  | "diagnosing"
  | "waiting_parts"
  | "repairing"
  | "done"
  | "closed"
  | "cancelled";

export type EstimateStatus = "none" | "proposed" | "approved" | "declined";

export const TICKET_ALLOWED_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  open: ["diagnosing", "cancelled"],
  diagnosing: ["waiting_parts", "repairing", "done", "cancelled"],
  waiting_parts: ["repairing", "diagnosing", "cancelled"],
  repairing: ["done", "waiting_parts"],
  done: ["closed"],
  closed: [],
  cancelled: [],
};

export function canTransitionTicketStatus(
  from: TicketStatus,
  to: TicketStatus,
  estimateStatus: EstimateStatus = "none",
): { allowed: boolean; reason?: string } {
  const allowedTargets = TICKET_ALLOWED_TRANSITIONS[from] ?? [];
  if (!allowedTargets.includes(to)) {
    return {
      allowed: false,
      reason: `Transisi status ${from} -> ${to} tidak diizinkan.`,
    };
  }
  if (to === "repairing" && estimateStatus === "proposed") {
    return {
      allowed: false,
      reason:
        "Estimasi biaya masih menunggu persetujuan pelanggan sebelum masuk tahap repairing.",
    };
  }
  return { allowed: true };
}

export const serviceEstimateSchema = z.object({
  ticketId: z.string().uuid(),
  amount: z.number().finite().min(0, "Estimasi biaya minimal Rp 0"),
  note: z.string().trim().max(1000).optional().nullable(),
  validUntil: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
    .optional()
    .nullable(),
});

export const WARRANTY_SERIAL_REGEX = /^[A-Za-z0-9-]{5,40}$/;

export function validateWarrantySerial(serial: string): boolean {
  return WARRANTY_SERIAL_REGEX.test(serial.trim().toUpperCase());
}

/**
 * Menghitung tanggal akhir garansi dengan aturan clamping akhir bulan
 * setara PostgreSQL `(start_date + make_interval(months => N))::date`.
 */
export function computeWarrantyEndDateJakarta(
  startDateIso: string,
  months: number,
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDateIso);
  if (!match) throw new Error("Format start_date tidak valid (YYYY-MM-DD)");
  if (!Number.isInteger(months) || months < 1 || months > 120) {
    throw new Error("Durasi garansi harus antara 1 sampai 120 bulan");
  }
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1; // 0-based
  const day = Number(match[3]);

  const totalMonths = year * 12 + monthIdx + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIdx = totalMonths % 12;
  const maxDayInTargetMonth = new Date(
    Date.UTC(targetYear, targetMonthIdx + 1, 0),
  ).getUTCDate();
  const clampedDay = Math.min(day, maxDayInTargetMonth);

  const mm = String(targetMonthIdx + 1).padStart(2, "0");
  const dd = String(clampedDay).padStart(2, "0");
  return `${targetYear}-${mm}-${dd}`;
}

export function buildAnonymizeConfirmPhrase(userId: string): string {
  return `ANONIMISASI ${userId.slice(0, 8).toUpperCase()}`;
}

export const FORBIDDEN_EXPORT_KEYS = new Set([
  "internal_notes",
  "admin_audit_logs",
  "audit_logs",
  "encrypted_password",
  "recovery_token",
  "confirmation_token",
]);

export function verifyExportPayloadClean(payload: unknown): {
  ok: boolean;
  forbiddenFound: string[];
} {
  const found: string[] = [];
  function walk(node: unknown, path: string) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (FORBIDDEN_EXPORT_KEYS.has(k)) {
        found.push(path ? `${path}.${k}` : k);
      }
      if (k === "is_internal" && v === true) {
        found.push(path ? `${path}.is_internal=true` : "is_internal=true");
      }
      walk(v, path ? `${path}.${k}` : k);
    }
  }
  walk(payload, "");
  return { ok: found.length === 0, forbiddenFound: found };
}

export const postUpsertSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  locale: z.enum(["id", "en"]),
  slug: z
    .string()
    .trim()
    .min(3, "Slug minimal 3 karakter")
    .max(120, "Slug maksimal 120 karakter")
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung"),
  title: z.string().trim().min(5, "Judul minimal 5 karakter").max(180),
  excerpt: z.string().trim().min(10, "Ringkasan minimal 10 karakter").max(350),
  content_md: z.string().trim().min(20, "Konten minimal 20 karakter"),
  cover_image: z.string().trim().max(500).optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  status: z.enum(["draft", "published"]),
  published_at: z.string().optional().nullable(),
  seo_title: z.string().trim().max(70, "SEO title maksimal 70 karakter").optional().nullable(),
  seo_description: z
    .string()
    .trim()
    .max(160, "SEO description maksimal 160 karakter")
    .optional()
    .nullable(),
});

export const reportRangeSchema = z
  .object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .refine(
    (d) => {
      const a = new Date(`${d.from}T00:00:00Z`).getTime();
      const b = new Date(`${d.to}T00:00:00Z`).getTime();
      if (Number.isNaN(a) || Number.isNaN(b) || b < a) return false;
      const days = (b - a) / 86_400_000;
      return days <= 366;
    },
    { message: "Rentang tanggal harus valid dan maksimal 366 hari" },
  );

export const ALLOWED_BLOG_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
export const MAX_BLOG_IMAGE_BYTES = 5 * 1024 * 1024;
