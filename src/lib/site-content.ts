import { unstable_cache } from "next/cache";
import type { AppLocale } from "@/lib/constants";
import { filterDemoRows } from "@/lib/demo-visibility";
import { env, hasSupabaseEnv } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";

export type HomeHeroBlock = {
  headline: string;
  subheadline: string;
  primary_cta_label?: string;
  secondary_cta_label?: string;
  image_path?: string;
};

export type AnnouncementBarBlock = {
  enabled: boolean;
  text: string;
  link?: string;
  starts_at?: string | null;
  ends_at?: string | null;
};

export type PublicFaqItem = {
  id: string;
  groupKey: "home" | "delivery" | "service" | "warranty" | "rental";
  locale: AppLocale;
  question: string;
  answer: string;
  sortOrder: number;
};

export type PublicClientLogo = {
  id: string;
  name: string;
  logoPath: string;
  logoUrl: string;
  url: string | null;
  sortOrder: number;
  isDemo: boolean;
};

export type PublicTestimonial = {
  id: string;
  locale: AppLocale;
  quote: string;
  authorName: string;
  authorRole: string;
  company: string;
  sortOrder: number;
};

export type PublicSiteContent = {
  homeHero: HomeHeroBlock | null;
  announcementBar: AnnouncementBarBlock | null;
  faqsByGroup: Record<string, PublicFaqItem[]>;
  clientLogos: PublicClientLogo[];
  testimonials: PublicTestimonial[];
};

const EMPTY_CONTENT: PublicSiteContent = {
  homeHero: null,
  announcementBar: null,
  faqsByGroup: {},
  clientLogos: [],
  testimonials: [],
};

export function buildSiteAssetUrl(assetPath: string): string {
  const clean = (assetPath ?? "").trim().replace(/^\/+/, "");
  if (!clean) return "";
  if (/^https?:\/\//i.test(clean)) return clean;
  if (!env.supabaseUrl) return `/${clean}`;
  return `${env.supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/site-assets/${clean}`;
}

export function isAnnouncementActiveNow(
  bar: AnnouncementBarBlock | null,
  nowMs = Date.now()
): boolean {
  if (!bar || !bar.enabled || !bar.text?.trim()) return false;
  if (bar.starts_at) {
    const s = Date.parse(bar.starts_at);
    if (Number.isFinite(s) && nowMs < s) return false;
  }
  if (bar.ends_at) {
    const e = Date.parse(bar.ends_at);
    if (Number.isFinite(e) && nowMs > e) return false;
  }
  return true;
}

type RawBlockRow = { key: string; locale: string; value: unknown };
type RawFaqRow = {
  id: string;
  group_key: string;
  locale: string;
  question: string;
  answer: string;
  sort_order: number | null;
};
type RawLogoRow = {
  id: string;
  name: string;
  logo_path: string;
  url: string | null;
  sort_order: number | null;
  is_demo: boolean | null;
};
type RawTestiRow = {
  id: string;
  locale: string;
  quote: string;
  author_name: string;
  author_role: string | null;
  company: string | null;
  sort_order: number | null;
};

async function fetchPublicSiteContentUncached(
  locale: AppLocale
): Promise<PublicSiteContent> {
  if (!hasSupabaseEnv()) return EMPTY_CONTENT;

  try {
    const supabase = createPublicClient();
    const [blocksRes, faqsRes, logosRes, testiRes] = await Promise.all([
      supabase
        .from("site_content_blocks" as never)
        .select("key, locale, value")
        .in("locale", locale === "en" ? ["en", "id"] : ["id"]),
      supabase
        .from("faqs" as never)
        .select("id, group_key, locale, question, answer, sort_order")
        .eq("is_active", true)
        .is("archived_at", null)
        .in("locale", locale === "en" ? ["en", "id"] : ["id"])
        .order("sort_order", { ascending: true }),
      supabase
        .from("client_logos" as never)
        .select("id, name, logo_path, url, sort_order, is_demo")
        .eq("is_active", true)
        .is("archived_at", null)
        .order("sort_order", { ascending: true }),
      supabase
        .from("testimonials" as never)
        .select("id, locale, quote, author_name, author_role, company, sort_order")
        .eq("is_active", true)
        .eq("consent_confirmed", true)
        .is("archived_at", null)
        .in("locale", locale === "en" ? ["en", "id"] : ["id"])
        .order("sort_order", { ascending: true }),
    ]);

    const blocks = (blocksRes.data ?? []) as unknown as RawBlockRow[];
    const pickBlock = <T,>(key: string): T | null => {
      const exact = blocks.find((b) => b.key === key && b.locale === locale);
      if (exact?.value && typeof exact.value === "object") {
        return exact.value as T;
      }
      if (locale === "en") {
        const fallbackId = blocks.find((b) => b.key === key && b.locale === "id");
        if (fallbackId?.value && typeof fallbackId.value === "object") {
          return fallbackId.value as T;
        }
      }
      return null;
    };

    const homeHero = pickBlock<HomeHeroBlock>("home_hero");
    const rawBanner = pickBlock<AnnouncementBarBlock>("announcement_bar");
    const announcementBar = isAnnouncementActiveNow(rawBanner) ? rawBanner : null;

    // FAQ: utamakan locale diminta; fallback ke 'id' per grup bila 'en' kosong
    const faqsByGroup: Record<string, PublicFaqItem[]> = {};
    const rawFaqs = (faqsRes.data ?? []) as unknown as RawFaqRow[];
    const groups = new Set(rawFaqs.map((f) => String(f.group_key)));
    for (const grp of groups) {
      const exact = rawFaqs.filter((f) => f.group_key === grp && f.locale === locale);
      const chosen =
        exact.length > 0
          ? exact
          : rawFaqs.filter((f) => f.group_key === grp && f.locale === "id");
      faqsByGroup[grp] = chosen.map((f) => ({
        id: String(f.id),
        groupKey: f.group_key as PublicFaqItem["groupKey"],
        locale: f.locale as AppLocale,
        question: String(f.question),
        answer: String(f.answer),
        sortOrder: Number(f.sort_order ?? 0),
      }));
    }

    const logoRows = (logosRes.data ?? []) as unknown as RawLogoRow[];
    const clientLogos: PublicClientLogo[] = filterDemoRows(
      logoRows.map((l) => {
        const cleanPath = String(l.logo_path ?? "").trim();
        return {
          id: String(l.id),
          name: String(l.name),
          logoPath: cleanPath,
          logoUrl: cleanPath ? buildSiteAssetUrl(cleanPath) : "",
          url: l.url ? String(l.url) : null,
          sortOrder: Number(l.sort_order ?? 0),
          isDemo: Boolean(l.is_demo),
        };
      })
    );

    const rawTesti = (testiRes.data ?? []) as unknown as RawTestiRow[];
    const exactTesti = rawTesti.filter((t) => t.locale === locale);
    const chosenTesti =
      exactTesti.length > 0
        ? exactTesti
        : rawTesti.filter((t) => t.locale === "id");

    const testimonials: PublicTestimonial[] = chosenTesti.map((t) => ({
      id: String(t.id),
      locale: t.locale as AppLocale,
      quote: String(t.quote),
      authorName: String(t.author_name),
      authorRole: String(t.author_role ?? ""),
      company: String(t.company ?? ""),
      sortOrder: Number(t.sort_order ?? 0),
    }));

    return {
      homeHero,
      announcementBar,
      faqsByGroup,
      clientLogos,
      testimonials,
    };
  } catch {
    return EMPTY_CONTENT;
  }
}

export const getPublicSiteContent = unstable_cache(
  fetchPublicSiteContentUncached,
  ["public-site-content"],
  { tags: ["site-content"], revalidate: 300 }
);
