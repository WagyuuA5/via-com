import { unstable_cache } from "next/cache";
import { env, hasSupabaseEnv } from "@/lib/env";
import { SITE_CONFIG } from "@/lib/site-config";
import { createPublicClient } from "@/lib/supabase/public";
import {
  formatOperatingHours,
  normalizeOperatingHours,
  type OperatingHoursSchedule,
} from "@/lib/operating-hours";
import {
  DEFAULT_WHATSAPP_CONTACTS,
  DEFAULT_WHATSAPP_MODE,
  normalizeWhatsAppMode,
  resolveActiveWhatsAppContacts,
  type WhatsAppContact,
  type WhatsAppMode,
} from "@/lib/whatsapp";
import { whatsappContactsSchema } from "@/lib/whatsapp-schema";

export type PublicSiteSettings = {
  brandName: string;
  companyLegalName: string;
  nib: string | null;
  responsiblePerson: string | null;
  email: string;
  phoneDisplay: string;
  officeAddress: string;
  officeLatitude: number | null;
  officeLongitude: number | null;
  operatingHours: string;
  operatingHoursSchedule: OperatingHoursSchedule;
  whatsappNumber: string;
  whatsappContacts: WhatsAppContact[];
  whatsappMode: WhatsAppMode;
  trustMetrics: {
    slaResponse: string;
    unitCapacity: string;
    minRental: string;
  };
};

const FALLBACK_PUBLIC_SETTINGS: PublicSiteSettings = {
  brandName: SITE_CONFIG.brandName,
  companyLegalName: SITE_CONFIG.companyLegalName,
  nib: null,
  responsiblePerson: null,
  email: SITE_CONFIG.email,
  phoneDisplay: SITE_CONFIG.phoneDisplay,
  officeAddress: SITE_CONFIG.officeAddress,
  officeLatitude: SITE_CONFIG.officeLatitude,
  officeLongitude: SITE_CONFIG.officeLongitude,
  operatingHours: formatOperatingHours(SITE_CONFIG.operatingHoursSchedule, "id"),
  operatingHoursSchedule: SITE_CONFIG.operatingHoursSchedule,
  whatsappNumber: DEFAULT_WHATSAPP_CONTACTS[0]?.number ?? env.whatsappNumber,
  whatsappContacts: [...DEFAULT_WHATSAPP_CONTACTS],
  whatsappMode: DEFAULT_WHATSAPP_MODE,
  trustMetrics: {
    slaResponse: SITE_CONFIG.trustMetrics[0].value,
    unitCapacity: SITE_CONFIG.trustMetrics[1].value,
    minRental: SITE_CONFIG.trustMetrics[2].value,
  },
};

async function fetchPublicSettingsUncached(): Promise<PublicSiteSettings> {
  if (!hasSupabaseEnv()) return FALLBACK_PUBLIC_SETTINGS;

  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("app_settings")
      .select("key, value")
      .eq("is_public", true);

    if (error || !data) return FALLBACK_PUBLIC_SETTINGS;

    const map = new Map<string, unknown>();
    for (const row of data) {
      map.set(row.key, row.value);
    }

    const asRecord = (val: unknown): Record<string, unknown> | undefined =>
      val && typeof val === "object" && !Array.isArray(val)
        ? (val as Record<string, unknown>)
        : undefined;

    const cp = asRecord(map.get("company_profile"));
    const tm = asRecord(map.get("trust_metrics"));
    const rawWaContacts = map.get("whatsapp_contacts");

    let configuredContacts: WhatsAppContact[] | undefined;
    if (Array.isArray(rawWaContacts)) {
      const parsed = whatsappContactsSchema.safeParse(rawWaContacts);
      if (parsed.success) {
        configuredContacts = parsed.data;
      }
    }

    const activeContacts = resolveActiveWhatsAppContacts(
      configuredContacts,
      env.whatsappNumber
    );

    const strOr = (obj: Record<string, unknown> | undefined, k: string, fb: string) => {
      const v = obj?.[k];
      return typeof v === "string" && v.trim().length > 0 ? v.trim() : fb;
    };

    const primaryWa =
      activeContacts[0]?.number ??
      strOr(cp, "whatsappNumber", FALLBACK_PUBLIC_SETTINGS.whatsappNumber);
    const operatingHoursSchedule = normalizeOperatingHours(
      cp?.operating_hours,
      SITE_CONFIG.operatingHoursSchedule
    );

    const numOrNull = (
      obj: Record<string, unknown> | undefined,
      k: string,
      min: number,
      max: number
    ): number | null => {
      const v = obj?.[k];
      if (typeof v !== "number" || !Number.isFinite(v)) return null;
      return v >= min && v <= max ? v : null;
    };

    return {
      brandName: strOr(cp, "brandName", FALLBACK_PUBLIC_SETTINGS.brandName),
      companyLegalName: strOr(cp, "companyLegalName", FALLBACK_PUBLIC_SETTINGS.companyLegalName),
      nib: typeof cp?.nib === "string" && cp.nib.trim() ? cp.nib.trim() : null,
      responsiblePerson:
        typeof cp?.responsiblePerson === "string" && cp.responsiblePerson.trim()
          ? cp.responsiblePerson.trim()
          : null,
      email: strOr(cp, "email", FALLBACK_PUBLIC_SETTINGS.email),
      phoneDisplay: strOr(cp, "phoneDisplay", FALLBACK_PUBLIC_SETTINGS.phoneDisplay),
      officeAddress: strOr(cp, "officeAddress", FALLBACK_PUBLIC_SETTINGS.officeAddress),
      officeLatitude: numOrNull(cp, "officeLatitude", -90, 90),
      officeLongitude: numOrNull(cp, "officeLongitude", -180, 180),
      operatingHours: formatOperatingHours(operatingHoursSchedule, "id"),
      operatingHoursSchedule,
      whatsappNumber: primaryWa,
      whatsappContacts: activeContacts,
      whatsappMode: normalizeWhatsAppMode(map.get("whatsapp_mode")),
      trustMetrics: {
        slaResponse: strOr(tm, "slaResponse", FALLBACK_PUBLIC_SETTINGS.trustMetrics.slaResponse),
        unitCapacity: strOr(tm, "unitCapacity", FALLBACK_PUBLIC_SETTINGS.trustMetrics.unitCapacity),
        minRental: strOr(tm, "minRental", FALLBACK_PUBLIC_SETTINGS.trustMetrics.minRental),
      },
    };
  } catch {
    return FALLBACK_PUBLIC_SETTINGS;
  }
}

export const getPublicSiteSettings = unstable_cache(
  fetchPublicSettingsUncached,
  ["public-app-settings"],
  { tags: ["app-settings"], revalidate: 300 }
);
