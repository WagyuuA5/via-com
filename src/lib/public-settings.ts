import { unstable_cache } from "next/cache";
import { env, hasSupabaseEnv } from "@/lib/env";
import { SITE_CONFIG } from "@/lib/site-config";
import { createPublicClient } from "@/lib/supabase/public";

export type PublicSiteSettings = {
  companyLegalName: string;
  email: string;
  phoneDisplay: string;
  officeAddress: string;
  operatingHours: string;
  whatsappNumber: string;
  trustMetrics: {
    slaResponse: string;
    unitCapacity: string;
    minRental: string;
  };
};

const FALLBACK_PUBLIC_SETTINGS: PublicSiteSettings = {
  companyLegalName: SITE_CONFIG.companyLegalName,
  email: SITE_CONFIG.email,
  phoneDisplay: SITE_CONFIG.phoneDisplay,
  officeAddress: SITE_CONFIG.officeAddress,
  operatingHours: SITE_CONFIG.operatingHours,
  whatsappNumber: env.whatsappNumber,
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

    const map = new Map<string, Record<string, unknown>>();
    for (const row of data) {
      if (row.value && typeof row.value === "object" && !Array.isArray(row.value)) {
        map.set(row.key, row.value as Record<string, unknown>);
      }
    }

    const cp = map.get("company_profile");
    const tm = map.get("trust_metrics");

    const strOr = (obj: Record<string, unknown> | undefined, k: string, fb: string) => {
      const v = obj?.[k];
      return typeof v === "string" && v.trim().length > 0 ? v.trim() : fb;
    };

    return {
      companyLegalName: strOr(cp, "companyLegalName", FALLBACK_PUBLIC_SETTINGS.companyLegalName),
      email: strOr(cp, "email", FALLBACK_PUBLIC_SETTINGS.email),
      phoneDisplay: strOr(cp, "phoneDisplay", FALLBACK_PUBLIC_SETTINGS.phoneDisplay),
      officeAddress: strOr(cp, "officeAddress", FALLBACK_PUBLIC_SETTINGS.officeAddress),
      operatingHours: strOr(cp, "operatingHours", FALLBACK_PUBLIC_SETTINGS.operatingHours),
      whatsappNumber: strOr(cp, "whatsappNumber", FALLBACK_PUBLIC_SETTINGS.whatsappNumber),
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
