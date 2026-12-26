import { adminPath } from "@/lib/surface";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@/lib/supabase/server";

export interface EmailOutboxRow {
  id: string;
  idempotency_key: string;
  template: string;
  to_email: string;
  locale: string;
  payload: Record<string, unknown>;
  status: "queued" | "sending" | "sent" | "failed" | "skipped";
  attempts: number;
  last_error: string | null;
  available_at: string;
  created_at: string;
  sent_at: string | null;
}

export interface PrelaunchCheckItem {
  key: string;
  label: string;
  status: "ok" | "warn" | "block";
  detail: string;
  fix_path: string;
}

export interface PrelaunchStatusData {
  checks: PrelaunchCheckItem[];
  demo_counts: {
    products: number;
    posts: number;
    warranties: number;
  };
}

export async function listAdminEmailOutbox(filters?: {
  status?: string;
  template?: string;
  q?: string;
}): Promise<EmailOutboxRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("email_outbox" as never)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (filters?.status && filters.status !== "all") {
    query = query.eq("status", filters.status);
  }
  if (filters?.template && filters.template !== "all") {
    query = query.eq("template", filters.template);
  }
  if (filters?.q?.trim()) {
    query = query.ilike("to_email", `%${filters.q.trim()}%`);
  }

  const { data } = await query;
  return (data ?? []) as unknown as EmailOutboxRow[];
}

export interface EmailOutboxSummary {
  provider: string;
  dailyCap: number;
  sentToday: number;
  queuedByPriority: { p1: number; p2: number; p3: number };
}

export async function getAdminEmailSummary(): Promise<EmailOutboxSummary> {
  const supabase = await createClient();
  const [capRes, rowsRes] = await Promise.all([
    supabase
      .from("app_settings")
      .select("value")
      .eq("key", "email_daily_cap")
      .maybeSingle(),
    supabase
      .from("email_outbox" as never)
      .select("status, priority, sent_at")
      .in("status", ["queued", "sent"])
      .limit(500),
  ]);

  const capData = capRes.data as unknown as { value?: unknown } | null;
  const rawCap = Number(capData?.value ?? 90);
  const dailyCap =
    Number.isFinite(rawCap) && rawCap >= 1 && rawCap <= 500 ? rawCap : 90;

  const jakartaToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  let sentToday = 0;
  const queuedByPriority = { p1: 0, p2: 0, p3: 0 };

  for (const r of (rowsRes.data ?? []) as unknown as Array<{
    status: string;
    priority?: number;
    sent_at?: string | null;
  }>) {
    if (r.status === "sent" && r.sent_at) {
      const sentDate = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
      }).format(new Date(r.sent_at));
      if (sentDate === jakartaToday) sentToday += 1;
    } else if (r.status === "queued") {
      if (r.priority === 1) queuedByPriority.p1 += 1;
      else if (r.priority === 3) queuedByPriority.p3 += 1;
      else queuedByPriority.p2 += 1;
    }
  }

  return {
    provider: (process.env.EMAIL_PROVIDER ?? "resend").trim() || "resend",
    dailyCap,
    sentToday,
    queuedByPriority,
  };
}

export async function getAdminPrelaunchStatus(): Promise<PrelaunchStatusData> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "admin_prelaunch_status" as never
  );

  const dbStatus: PrelaunchStatusData =
    !error && data
      ? (data as unknown as PrelaunchStatusData)
      : {
          checks: [],
          demo_counts: { products: 0, posts: 0, warranties: 0 },
        };

  // Cek sisi aplikasi dari environment variables (TANPA menampilkan nilai rahasia)
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim();
  const saltLen = (process.env.WARRANTY_HASH_SALT ?? "").trim().length;
  const adminHost = (process.env.ADMIN_HOST ?? "").trim();
  const allowAdminPathInProd =
    (process.env.ALLOW_ADMIN_PATH_IN_PRODUCTION ?? "").trim() === "1";
  const turnstileReady =
    Boolean((process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "").trim()) &&
    Boolean((process.env.TURNSTILE_SECRET_KEY ?? "").trim());

  // Cek informatif konten hero di site_content_blocks (bagian klien/testimoni kosong tidak perlu peringatan)
  const { data: heroRows } = await supabase
    .from("site_content_blocks" as never)
    .select("locale")
    .eq("key", "home_hero");
  const heroCustomized = Array.isArray(heroRows) && heroRows.length > 0;

  // Cek NIB & Nama Penanggung Jawab di app_settings.company_profile (pemblokir peluncuran Fase 14)
  const { data: companyProfileRow } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "company_profile")
    .maybeSingle();
  const cpVal = ((companyProfileRow as unknown as { value?: Record<string, unknown> } | null)?.value ?? {}) as Record<string, unknown>;
  const hasNib = typeof cpVal.nib === "string" && cpVal.nib.trim().length > 0;
  const hasPic =
    typeof cpVal.responsiblePerson === "string" &&
    cpVal.responsiblePerson.trim().length > 0;

  // Cek konfirmasi tarif pengantaran (fee_confirmed)
  const { data: zoneFeeRows } = await supabase
    .from("delivery_zones")
    .select("fee_confirmed")
    .eq("is_active", true);
  const activeZones = (zoneFeeRows ?? []) as unknown as Array<{
    fee_confirmed?: boolean | null;
  }>;
  const confirmedZonesCount = activeZones.filter((z) =>
    Boolean(z.fee_confirmed)
  ).length;
  const unconfirmedZonesCount = activeZones.length - confirmedZonesCount;

  const brandDir = path.join(process.cwd(), "public", "brand");
  const hasOfficialLogo = fs.existsSync(
    path.join(brandDir, "logo-wordmark.png")
  );
  const hasOfficialMap = fs.existsSync(
    path.join(brandDir, "peta-via-computer.webp")
  );

  const appChecks: PrelaunchCheckItem[] = [
    {
      key: "brand_assets_official",
      label: "Logo resmi & screenshot peta toko di public/brand/",
      status: hasOfficialLogo && hasOfficialMap ? "ok" : "warn",
      detail:
        hasOfficialLogo && hasOfficialMap
          ? "Berkas logo-wordmark.png dan peta-via-computer.webp tersedia di public/brand/."
          : `Belum lengkap — logo-wordmark.png: ${hasOfficialLogo ? "ada" : "belum ada"}, peta-via-computer.webp: ${hasOfficialMap ? "ada" : "belum ada"}. Ekstrak berkas resmi ke public/brand/.`,
      fix_path: "/admin/pengaturan",
    },
    {
      key: "company_legal_identity",
      label: "Identitas Usaha: NIB & Penanggung Jawab (/admin/pengaturan)",
      status: hasNib && hasPic ? "ok" : "block",
      detail:
        hasNib && hasPic
          ? "NIB dan Nama Penanggung Jawab sudah diisi di Profil Usaha."
          : `Pemblokir peluncuran: ${!hasNib ? "NIB" : ""}${!hasNib && !hasPic ? " dan " : ""}${!hasPic ? "Nama Penanggung Jawab" : ""} belum diisi di Pengaturan.`,
      fix_path: adminPath("/pengaturan"),
    },
    {
      key: "delivery_zones_fee_confirmed",
      label: "Konfirmasi tarif pengantaran nyata (/admin/pengantaran)",
      status:
        confirmedZonesCount === 0
          ? "block"
          : unconfirmedZonesCount > 0
            ? "warn"
            : "ok",
      detail:
        confirmedZonesCount === 0
          ? `0 dari ${activeZones.length} zona aktif terkonfirmasi — checkout diblokir sampai minimal 1 zona dikonfirmasi.`
          : unconfirmedZonesCount > 0
            ? `${confirmedZonesCount} zona terkonfirmasi, ${unconfirmedZonesCount} zona masih belum dikonfirmasi.`
            : `Seluruh ${confirmedZonesCount} zona pengantaran aktif sudah terkonfirmasi.`,
      fix_path: adminPath("/pengantaran"),
    },
    {
      key: "site_content_hero",
      label: "Konten Hero & Pengumuman Situs (/admin/konten)",
      status: heroCustomized ? "ok" : "warn",
      detail: heroCustomized
        ? "Hero beranda sudah disesuaikan di CMS Konten Situs."
        : "Informatif: hero beranda masih memakai teks bawaan; dapat disesuaikan kapan saja di Konten Situs.",
      fix_path: adminPath("/konten"),
    },
    {
      key: "env_admin_host",
      label: adminHost
        ? "Pemisahan host admin (ADMIN_HOST aktif)"
        : allowAdminPathInProd
          ? "Admin di jalur yang sama (ALLOW_ADMIN_PATH_IN_PRODUCTION=1)"
          : "Pemisahan host admin (ADMIN_HOST aktif, bukan mode path)",
      status: adminHost ? "ok" : allowAdminPathInProd ? "warn" : "block",
      detail: adminHost
        ? "Mode host aktif (ADMIN_HOST terkonfigurasi)."
        : allowAdminPathInProd
          ? "Peringatan: mode jalur (/admin di host yang sama) diizinkan secara eksplisit. Panel tetap dilindungi autentikasi, MFA aal2, RLS, dan requireAdmin()."
          : "ADMIN_HOST kosong tanpa ALLOW_ADMIN_PATH_IN_PRODUCTION=1. Isi ADMIN_HOST (disarankan) atau aktifkan ALLOW_ADMIN_PATH_IN_PRODUCTION=1 secara sadar.",
      fix_path: adminPath("/peluncuran"),
    },
    {
      key: "env_site_url",
      label: "Domain kanonis NEXT_PUBLIC_SITE_URL bukan localhost",
      status:
        siteUrl.startsWith("https://") && !siteUrl.includes("localhost")
          ? "ok"
          : "block",
      detail: siteUrl
        ? "Terisi (pastikan menggunakan URL HTTPS produksi situs pelanggan)."
        : "Belum diisi di environment variable hosting.",
      fix_path: adminPath("/peluncuran"),
    },
    {
      key: "env_warranty_salt",
      label: "WARRANTY_HASH_SALT terisi >= 32 karakter",
      status: saltLen >= 32 ? "ok" : "block",
      detail:
        saltLen >= 32
          ? "Panjang memenuhi syarat (>= 32 karakter)."
          : "Belum memenuhi 32 karakter (wajib di produksi).",
      fix_path: adminPath("/peluncuran"),
    },
    {
      key: "env_turnstile",
      label: "Cloudflare Turnstile (site key + secret key) terkonfigurasi",
      status: turnstileReady ? "ok" : "warn",
      detail: turnstileReady
        ? "Keduanya terdeteksi aktif di server."
        : "Belum diisi — wajib dilengkapi sebelum membuka form publik ke internet.",
      fix_path: adminPath("/peluncuran"),
    },
    {
      key: "env_email_provider",
      label: "Penyedia Email Transaksional (EMAIL_PROVIDER)",
      status:
        (process.env.EMAIL_PROVIDER ?? "").trim().toLowerCase() === "gmail_script"
          ? Boolean((process.env.GMAIL_RELAY_URL ?? "").trim()) &&
            Boolean((process.env.GMAIL_RELAY_SECRET ?? "").trim())
            ? "ok"
            : "warn"
          : Boolean((process.env.RESEND_API_KEY ?? "").trim())
            ? "ok"
            : "warn",
      detail:
        (process.env.EMAIL_PROVIDER ?? "").trim().toLowerCase() === "gmail_script"
          ? `Mode gratis gmail_script — URL relay: ${process.env.GMAIL_RELAY_URL?.trim() ? "ada" : "kosong"}, rahasia relay: ${process.env.GMAIL_RELAY_SECRET?.trim() ? "ada" : "kosong"}.`
          : "Mode default (resend) — set EMAIL_PROVIDER=gmail_script + rahasia relay untuk mode gratis tanpa domain, atau lengkapi RESEND_API_KEY.",
      fix_path: adminPath("/email"),
    },
  ];

  return {
    checks: [...dbStatus.checks, ...appChecks],
    demo_counts: dbStatus.demo_counts,
  };
}
