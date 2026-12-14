import { createClient } from "@/lib/supabase/server";
import type {
  AnnouncementBarBlock,
  HomeHeroBlock,
} from "@/lib/site-content";
import type { ContentLocale, FaqGroupKey } from "./schemas-11c";

export type AdminFaqRow = {
  id: string;
  groupKey: FaqGroupKey;
  locale: ContentLocale;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
};

export type AdminClientLogoRow = {
  id: string;
  name: string;
  logoPath: string;
  url: string | null;
  sortOrder: number;
  isActive: boolean;
};

export type AdminTestimonialRow = {
  id: string;
  locale: ContentLocale;
  quote: string;
  authorName: string;
  authorRole: string;
  company: string;
  sortOrder: number;
  isActive: boolean;
  consentConfirmed: boolean;
};

export type AdminFeaturedProductRow = {
  id: string;
  name: string;
  brand: string;
  slug: string;
  isActive: boolean;
  isFeatured: boolean;
  featuredOrder: number | null;
};

export type AdminSiteContentData = {
  hero: Record<ContentLocale, HomeHeroBlock | null>;
  banner: Record<ContentLocale, AnnouncementBarBlock | null>;
  faqs: AdminFaqRow[];
  clientLogos: AdminClientLogoRow[];
  testimonials: AdminTestimonialRow[];
  products: AdminFeaturedProductRow[];
};

type RawBlockRow = { key: string; locale: string; value: unknown };
type RawFaqRow = {
  id: string;
  group_key: string;
  locale: string;
  question: string;
  answer: string;
  sort_order: number | null;
  is_active: boolean | null;
};
type RawLogoRow = {
  id: string;
  name: string;
  logo_path: string;
  url: string | null;
  sort_order: number | null;
  is_active: boolean | null;
};
type RawTestiRow = {
  id: string;
  locale: string;
  quote: string;
  author_name: string;
  author_role: string | null;
  company: string | null;
  sort_order: number | null;
  is_active: boolean | null;
  consent_confirmed: boolean | null;
};
type RawProdRow = {
  id: string;
  name: string;
  brand: string;
  slug: string;
  is_active: boolean | null;
  is_featured: boolean | null;
  featured_order: number | null;
};

export async function getAdminSiteContentData(): Promise<AdminSiteContentData> {
  const supabase = await createClient();

  const [blocksRes, faqsRes, logosRes, testiRes, prodRes] = await Promise.all([
    supabase.from("site_content_blocks" as never).select("key, locale, value"),
    supabase
      .from("faqs" as never)
      .select("id, group_key, locale, question, answer, sort_order, is_active")
      .is("archived_at", null)
      .order("group_key", { ascending: true })
      .order("sort_order", { ascending: true }),
    supabase
      .from("client_logos" as never)
      .select("id, name, logo_path, url, sort_order, is_active")
      .is("archived_at", null)
      .order("sort_order", { ascending: true }),
    supabase
      .from("testimonials" as never)
      .select(
        "id, locale, quote, author_name, author_role, company, sort_order, is_active, consent_confirmed"
      )
      .is("archived_at", null)
      .order("sort_order", { ascending: true }),
    supabase
      .from("products")
      .select("id, name, brand, slug, is_active, is_featured, featured_order")
      .order("is_featured", { ascending: false })
      .order("featured_order", { ascending: true, nullsFirst: false })
      .order("name", { ascending: true })
      .limit(100),
  ]);

  const blocks = (blocksRes.data ?? []) as unknown as RawBlockRow[];
  const findBlock = <T,>(key: string, locale: ContentLocale): T | null => {
    const row = blocks.find((b) => b.key === key && b.locale === locale);
    return row?.value && typeof row.value === "object" ? (row.value as T) : null;
  };

  const faqRows = (faqsRes.data ?? []) as unknown as RawFaqRow[];
  const logoRows = (logosRes.data ?? []) as unknown as RawLogoRow[];
  const testiRows = (testiRes.data ?? []) as unknown as RawTestiRow[];
  const prodRows = (prodRes.data ?? []) as unknown as RawProdRow[];

  return {
    hero: {
      id: findBlock<HomeHeroBlock>("home_hero", "id"),
      en: findBlock<HomeHeroBlock>("home_hero", "en"),
    },
    banner: {
      id: findBlock<AnnouncementBarBlock>("announcement_bar", "id"),
      en: findBlock<AnnouncementBarBlock>("announcement_bar", "en"),
    },
    faqs: faqRows.map((r) => ({
      id: String(r.id),
      groupKey: r.group_key as FaqGroupKey,
      locale: r.locale as ContentLocale,
      question: String(r.question),
      answer: String(r.answer),
      sortOrder: Number(r.sort_order ?? 0),
      isActive: Boolean(r.is_active),
    })),
    clientLogos: logoRows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      logoPath: String(r.logo_path),
      url: r.url ? String(r.url) : null,
      sortOrder: Number(r.sort_order ?? 0),
      isActive: Boolean(r.is_active),
    })),
    testimonials: testiRows.map((r) => ({
      id: String(r.id),
      locale: r.locale as ContentLocale,
      quote: String(r.quote),
      authorName: String(r.author_name),
      authorRole: String(r.author_role ?? ""),
      company: String(r.company ?? ""),
      sortOrder: Number(r.sort_order ?? 0),
      isActive: Boolean(r.is_active),
      consentConfirmed: Boolean(r.consent_confirmed),
    })),
    products: prodRows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      brand: String(r.brand),
      slug: String(r.slug),
      isActive: Boolean(r.is_active),
      isFeatured: Boolean(r.is_featured),
      featuredOrder: r.featured_order !== null ? Number(r.featured_order) : null,
    })),
  };
}
