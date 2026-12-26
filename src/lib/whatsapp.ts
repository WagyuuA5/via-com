import type { AppLocale } from "./constants";

export type WhatsAppMode = "chooser" | "first" | "round_robin";

export const DEFAULT_WHATSAPP_MODE: WhatsAppMode = "chooser";

export function normalizeWhatsAppMode(raw: unknown): WhatsAppMode {
  if (raw === "first" || raw === "round_robin" || raw === "chooser") {
    return raw;
  }
  return DEFAULT_WHATSAPP_MODE;
}

export type WhatsAppSelectionResult =
  | { action: "none" }
  | { action: "picker" }
  | { action: "direct"; contact: WhatsAppContact; nextIndex: number };

/**
 * Menentukan perilaku tombol WhatsApp berdasarkan jumlah kontak aktif & whatsapp_mode:
 * - 0 kontak -> none (tautan ke /kontak)
 * - 1 kontak -> direct ke kontak tunggal
 * - >=2 kontak:
 *   - 'chooser' -> buka pemilih kontak (Admin 1 / Admin 2)
 *   - 'first' -> langsung ke kontak aktif pertama
 *   - 'round_robin' -> bergiliran per perangkat memakai indeks lokal
 */
export function selectWhatsAppContact(
  contacts: readonly WhatsAppContact[],
  mode: WhatsAppMode = "chooser",
  currentIndex = 0
): WhatsAppSelectionResult {
  if (contacts.length === 0) return { action: "none" };
  if (contacts.length === 1) {
    return { action: "direct", contact: contacts[0]!, nextIndex: 0 };
  }
  if (mode === "first") {
    return { action: "direct", contact: contacts[0]!, nextIndex: 0 };
  }
  if (mode === "round_robin") {
    const safeIdx =
      Number.isInteger(currentIndex) && currentIndex >= 0
        ? currentIndex % contacts.length
        : 0;
    return {
      action: "direct",
      contact: contacts[safeIdx]!,
      nextIndex: (safeIdx + 1) % contacts.length,
    };
  }
  return { action: "picker" };
}

export type WhatsAppContact = {
  id: string;
  label: string;
  number: string;
  role: string;
  active: boolean;
  order: number;
};

/**
 * Dua kontak admin awal V-com.id (data nyata; digantikan oleh app_settings.whatsapp_contacts
 * setelah admin menyimpannya dari panel admin).
 */
export const DEFAULT_WHATSAPP_CONTACTS: readonly WhatsAppContact[] = [
  {
    id: "admin-1",
    label: "Admin 1",
    number: "6285694540860",
    role: "Sewa Korporat & Penawaran",
    active: true,
    order: 1,
  },
  {
    id: "admin-2",
    label: "Admin 2",
    number: "6285711117108",
    role: "Pembelian, Servis & Pengantaran",
    active: true,
    order: 2,
  },
];

const MAX_WA_MESSAGE_LENGTH = 800;

/**
 * Menormalisasi nomor WhatsApp ke format digit internasional (62...):
 * - Membuang seluruh karakter non-digit
 * - Awalan 0 diubah menjadi 62
 * - Menerima +62... dan 62...
 * - Validasi panjang 10–15 digit; tolak lainnya (kembalikan null)
 */
export function normalizeWhatsAppNumber(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Tolak karakter mencurigakan selain digit, spasi, +, -, (, ), titik
  if (/[^0-9+\-().\s]/.test(trimmed)) return null;

  let digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = `62${digits.slice(1)}`;
  }

  if (digits.length < 10 || digits.length > 15) return null;
  if (!/^[1-9]\d{9,14}$/.test(digits)) return null;

  return digits;
}

/**
 * Memformat nomor normalisasi (mis. 6285694540860) menjadi tampilan ramah baca (+62 856-9454-0860).
 */
export function formatWhatsAppDisplay(raw: string): string {
  const normalized = normalizeWhatsAppNumber(raw);
  if (!normalized) return raw;
  if (normalized.startsWith("62") && normalized.length >= 11) {
    const rest = normalized.slice(2);
    if (rest.length === 11) {
      return `+62 ${rest.slice(0, 3)}-${rest.slice(3, 7)}-${rest.slice(7)}`;
    }
    if (rest.length === 10) {
      return `+62 ${rest.slice(0, 3)}-${rest.slice(3, 6)}-${rest.slice(6)}`;
    }
    return `+62 ${rest.slice(0, 3)}-${rest.slice(3, 7)}-${rest.slice(7)}`;
  }
  return `+${normalized}`;
}

/**
 * Membersihkan teks pesan dari karakter kontrol dan membatasi panjang maksimal ~800 karakter.
 */
export function sanitizeWhatsAppMessage(message: string): string {
  const cleaned = message
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
  if (cleaned.length <= MAX_WA_MESSAGE_LENGTH) return cleaned;
  return `${cleaned.slice(0, MAX_WA_MESSAGE_LENGTH - 1).trimEnd()}…`;
}

/**
 * Membangun URL click-to-chat resmi https://wa.me/<digits>?text=<encoded>.
 */
export function buildWaLink(
  number: string | null | undefined,
  message?: string
): string | null {
  const normalized = normalizeWhatsAppNumber(number);
  if (!normalized) return null;

  if (!message || !message.trim()) {
    return `https://wa.me/${normalized}`;
  }

  const safeMsg = sanitizeWhatsAppMessage(message);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(safeMsg)}`;
}

export type WhatsAppMessageContext =
  | { type: "general" }
  | { type: "product"; productName: string; productUrl?: string; mode?: "rent" | "buy" }
  | { type: "rfq"; rfqNumber: string }
  | { type: "order"; orderNumber: string }
  | { type: "service"; ticketNumber?: string }
  | { type: "warranty"; serialNumber?: string }
  | { type: "delivery"; location?: string }
  | { type: "contact" };

/**
 * Pembuat pesan WhatsApp kontekstual (Bahasa Indonesia & Inggris),
 * tanpa menyertakan PII selain referensi publik yang tampil di halaman.
 */
export function buildContextWhatsAppMessage(
  ctx: WhatsAppMessageContext,
  locale: AppLocale = "id"
): string {
  const isEn = locale === "en";

  switch (ctx.type) {
    case "general":
      return isEn
        ? "Hello Via Computama team, I would like to inquire about corporate laptop rental or purchase."
        : "Halo tim Via Computama, saya ingin konsultasi mengenai sewa/pembelian laptop untuk perusahaan.";
    case "product": {
      const action =
        ctx.mode === "rent"
          ? isEn
            ? "renting"
            : "sewa"
          : ctx.mode === "buy"
            ? isEn
              ? "purchasing"
              : "pembelian"
            : isEn
              ? "inquiring about"
              : "menanyakan";
      const urlSuffix = ctx.productUrl ? ` (${ctx.productUrl})` : "";
      return isEn
        ? `Hello Via Computama team, I am interested in ${action} ${ctx.productName}${urlSuffix}.`
        : `Halo tim Via Computama, saya tertarik ${action} unit ${ctx.productName}${urlSuffix}.`;
    }
    case "rfq":
      return isEn
        ? `Hello Via Computama team, I would like to follow up on corporate rental RFQ ${ctx.rfqNumber}.`
        : `Halo tim Via Computama, saya ingin menindaklanjuti permintaan penawaran (RFQ) nomor ${ctx.rfqNumber}.`;
    case "order":
      return isEn
        ? `Hello Via Computama team, I would like to confirm order/payment for ${ctx.orderNumber}.`
        : `Halo tim Via Computama, saya ingin konfirmasi pesanan/pembayaran nomor ${ctx.orderNumber}.`;
    case "service":
      return ctx.ticketNumber
        ? isEn
          ? `Hello Via Computama team, I would like an update on service ticket ${ctx.ticketNumber}.`
          : `Halo tim Via Computama, saya ingin menanyakan progres tiket servis nomor ${ctx.ticketNumber}.`
        : isEn
          ? "Hello Via Computama team, I would like to inquire about laptop/PC repair service."
          : "Halo tim Via Computama, saya ingin berkonsultasi mengenai layanan servis laptop/PC.";
    case "warranty":
      return ctx.serialNumber
        ? isEn
          ? `Hello Via Computama team, I need assistance regarding warranty for device serial ${ctx.serialNumber}.`
          : `Halo tim Via Computama, saya membutuhkan bantuan terkait garansi perangkat nomor seri ${ctx.serialNumber}.`
        : isEn
          ? "Hello Via Computama team, I would like to inquire about device warranty."
          : "Halo tim Via Computama, saya ingin menanyakan informasi garansi perangkat.";
    case "delivery":
      return isEn
        ? `Hello Via Computama team, I would like to confirm delivery schedule/coverage for ${ctx.location || "Jabodetabek"}.`
        : `Halo tim Via Computama, saya ingin konfirmasi jangkauan dan jadwal pengantaran ke wilayah ${ctx.location || "Jabodetabek"}.`;
    case "contact":
      return isEn
        ? "Hello Via Computama team, I would like to inquire about your services."
        : "Halo tim Via Computama, saya ingin menanyakan layanan Via Computama.";
  }
}

/**
 * Mengembalikan daftar kontak WhatsApp aktif yang sudah dinormalisasi & terurut.
 * - Jika `configuredContacts` disetel (array, termasuk array kosong `[]` ketika admin menonaktifkan semua),
 *   gunakan data tersebut.
 * - Jika belum dikonfigurasi di database (`null` / `undefined`), gunakan `DEFAULT_WHATSAPP_CONTACTS`,
 *   dengan `envFallback` hanya sebagai cadangan terakhir.
 */
export function resolveActiveWhatsAppContacts(
  configuredContacts?: readonly WhatsAppContact[] | null,
  envFallback?: string | null
): WhatsAppContact[] {
  if (Array.isArray(configuredContacts)) {
    return configuredContacts
      .filter((c) => c.active)
      .map((c) => {
        const normalized = normalizeWhatsAppNumber(c.number);
        return normalized ? { ...c, number: normalized } : null;
      })
      .filter((c): c is WhatsAppContact => c !== null)
      .sort((a, b) => a.order - b.order);
  }

  const defaults = DEFAULT_WHATSAPP_CONTACTS.filter((c) => c.active).map((c) => ({
    ...c,
  }));
  if (defaults.length > 0) return defaults;

  const fallbackNorm = normalizeWhatsAppNumber(envFallback);
  if (fallbackNorm) {
    return [
      {
        id: "env-fallback",
        label: "Admin Via Computama",
        number: fallbackNorm,
        role: "Layanan Pelanggan",
        active: true,
        order: 1,
      },
    ];
  }
  return [];
}
