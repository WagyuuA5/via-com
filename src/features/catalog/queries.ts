import type { AppLocale } from "@/lib/constants";
import { hasSupabaseEnv } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import type {
  CatalogCategory,
  CatalogFilterOptions,
  CatalogFilterParams,
  CatalogListResult,
  CatalogMode,
  CatalogProduct,
} from "./types";
import { getStockStatus, normalizeSpecs } from "./utils";

const PAGE_SIZE = 12;

type RawProductRow = {
  id: string;
  slug: string;
  name: string;
  name_en?: string | null;
  brand: string;
  description: string | null;
  description_en?: string | null;
  specs: unknown;
  images: string[] | null;
  is_for_sale: boolean;
  is_for_rent: boolean;
  sale_price: number | null;
  stock_sale: number | null;
  created_at: string;
  categories: { id: string; slug: string; name: string; name_en?: string | null } | null;
  rental_items:
    | {
        price_per_day: number;
        price_per_month: number;
        min_qty: number;
        min_duration_days: number;
        stock_available: number;
      }
    | Array<{
        price_per_day: number;
        price_per_month: number;
        min_qty: number;
        min_duration_days: number;
        stock_available: number;
      }>
    | null;
};

function mapProduct(
  row: RawProductRow,
  mode: CatalogMode,
  locale: AppLocale = "id"
): CatalogProduct {
  const rentalRaw = Array.isArray(row.rental_items)
    ? (row.rental_items[0] ?? null)
    : row.rental_items;

  const rental = rentalRaw
    ? {
        pricePerDay: Number(rentalRaw.price_per_day),
        pricePerMonth: Number(rentalRaw.price_per_month),
        minQty: rentalRaw.min_qty,
        minDurationDays: rentalRaw.min_duration_days,
        stockAvailable: rentalRaw.stock_available,
      }
    : null;

  const localizedName =
    locale === "en" && row.name_en?.trim() ? row.name_en.trim() : row.name;
  const localizedDesc =
    locale === "en" && row.description_en?.trim()
      ? row.description_en.trim()
      : row.description;
  const localizedCategory = row.categories
    ? {
        id: row.categories.id,
        slug: row.categories.slug,
        name:
          locale === "en" && row.categories.name_en?.trim()
            ? row.categories.name_en.trim()
            : row.categories.name,
      }
    : null;

  return {
    id: row.id,
    slug: row.slug,
    name: localizedName,
    brand: row.brand,
    description: localizedDesc,
    specs: normalizeSpecs(row.specs),
    images: row.images ?? [],
    isForSale: row.is_for_sale,
    isForRent: row.is_for_rent,
    salePrice: row.sale_price !== null ? Number(row.sale_price) : null,
    stockSale: row.stock_sale ?? 0,
    category: localizedCategory,
    rental,
    stockStatus: getStockStatus(
      mode,
      row.is_for_sale,
      row.is_for_rent,
      mode === "rent" ? rental?.stockAvailable : row.stock_sale
    ),
    createdAt: row.created_at,
  };
}

const PRODUCT_SELECT =
  "id, slug, name, name_en, brand, description, description_en, specs, images, is_for_sale, is_for_rent, sale_price, stock_sale, created_at, categories(id, slug, name, name_en), rental_items(price_per_day, price_per_month, min_qty, min_duration_days, stock_available)";

export async function getCatalogFilterOptions(
  mode: CatalogMode,
  locale: AppLocale = "id"
): Promise<CatalogFilterOptions> {
  if (!hasSupabaseEnv()) return { categories: [], brands: [] };

  const supabase = createPublicClient();
  const modeColumn = mode === "rent" ? "is_for_rent" : "is_for_sale";

  const [catRes, brandRes] = await Promise.all([
    supabase
      .from("categories")
      .select("id, slug, name, name_en")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("products")
      .select("brand, category_id, specs")
      .eq("is_active", true)
      .eq(modeColumn, true),
  ]);

  const prodRows = (brandRes.data ?? []) as Array<{
    brand: string;
    category_id: string | null;
    specs: unknown;
  }>;
  const catCountMap = new Map<string, number>();
  const brandCounts: Record<string, number> = {};
  const typeCountMap = new Map<string, number>();
  const attrMaps = {
    cpu: new Map<string, number>(),
    ram: new Map<string, number>(),
    storage: new Map<string, number>(),
    display: new Map<string, number>(),
  };

  for (const row of prodRows) {
    if (row.category_id) {
      catCountMap.set(row.category_id, (catCountMap.get(row.category_id) ?? 0) + 1);
    }
    const b = row.brand?.trim();
    if (b) {
      brandCounts[b] = (brandCounts[b] ?? 0) + 1;
    }
    const specs = normalizeSpecs(row.specs);
    const tipeVal = specs.type || specs.tipe;
    if (tipeVal) {
      typeCountMap.set(tipeVal, (typeCountMap.get(tipeVal) ?? 0) + 1);
    }
    for (const key of ["cpu", "ram", "storage", "display"] as const) {
      const v = specs[key];
      if (v) {
        attrMaps[key].set(v, (attrMaps[key].get(v) ?? 0) + 1);
      }
    }
  }

  const toSortedCounts = (m: Map<string, number>) =>
    Array.from(m.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => a.value.localeCompare(b.value, locale));

  const rawCats = ((catRes.data ?? []) as unknown) as Array<{
    id: string;
    slug: string;
    name: string;
    name_en?: string | null;
  }>;
  const categories: CatalogCategory[] = rawCats.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: locale === "en" && c.name_en?.trim() ? c.name_en.trim() : c.name,
    count: catCountMap.get(c.id) ?? 0,
  }));
  const brands = Object.keys(brandCounts).sort((a, b) =>
    a.localeCompare(b, locale)
  );

  return {
    categories,
    brands,
    brandCounts,
    types: toSortedCounts(typeCountMap),
    attributes: {
      cpu: toSortedCounts(attrMaps.cpu),
      ram: toSortedCounts(attrMaps.ram),
      storage: toSortedCounts(attrMaps.storage),
      display: toSortedCounts(attrMaps.display),
    },
  };
}

export async function getCatalogProducts(
  mode: CatalogMode,
  filters: CatalogFilterParams,
  locale: AppLocale = "id"
): Promise<CatalogListResult> {
  if (!hasSupabaseEnv()) {
    return {
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: PAGE_SIZE,
      totalPages: 1,
    };
  }

  const supabase = createPublicClient();
  const modeColumn = mode === "rent" ? "is_for_rent" : "is_for_sale";

  let query = supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("is_active", true)
    .eq(modeColumn, true);

  if (filters.q) {
    const safeQ = filters.q.replace(/[%_,]/g, " ").trim();
    if (safeQ) {
      query = query.or(
        `name.ilike.%${safeQ}%,name_en.ilike.%${safeQ}%,brand.ilike.%${safeQ}%`
      );
    }
  }

  const selectedBrands = filters.brand
    ? filters.brand
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    : [];
  const selectedCategories = filters.kategori
    ? filters.kategori
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const { data, error } = await query;
  if (error || !data) {
    return {
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: PAGE_SIZE,
      totalPages: 1,
    };
  }

  let items = (data as unknown as RawProductRow[]).map((row) =>
    mapProduct(row, mode, locale)
  );

  if (selectedBrands.length > 0) {
    items = items.filter((item) =>
      selectedBrands.includes(item.brand.trim().toLowerCase())
    );
  }

  if (selectedCategories.length > 0) {
    items = items.filter(
      (item) =>
        item.category?.slug && selectedCategories.includes(item.category.slug)
    );
  }

  const parseMultiLower = (raw?: string) =>
    raw
      ? raw
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      : [];

  const selectedTypes = parseMultiLower(filters.tipe);
  if (selectedTypes.length > 0) {
    items = items.filter((item) => {
      const val = (item.specs.type || item.specs.tipe || "").toLowerCase();
      return Boolean(val) && selectedTypes.includes(val);
    });
  }

  for (const attrKey of ["cpu", "ram", "storage", "display"] as const) {
    const selectedVals = parseMultiLower(filters[attrKey]);
    if (selectedVals.length > 0) {
      items = items.filter((item) => {
        const val = (item.specs[attrKey] ?? "").toLowerCase();
        return Boolean(val) && selectedVals.includes(val);
      });
    }
  }

  if (filters.stok === "tersedia") {
    items = items.filter((item) => item.stockStatus !== "out_of_stock");
  }

  const getPrice = (item: CatalogProduct): number => {
    if (mode === "rent") return item.rental?.pricePerMonth ?? 0;
    return item.salePrice ?? 0;
  };

  if (filters.hargaMin !== undefined) {
    items = items.filter((item) => getPrice(item) >= filters.hargaMin!);
  }

  if (filters.hargaMaks !== undefined) {
    items = items.filter((item) => getPrice(item) <= filters.hargaMaks!);
  }

  items.sort((a, b) => {
    switch (filters.urut) {
      case "harga-terendah":
        return getPrice(a) - getPrice(b);
      case "harga-tertinggi":
        return getPrice(b) - getPrice(a);
      case "nama":
        return a.name.localeCompare(b.name, "id");
      case "terbaru":
      default:
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
    }
  });

  const totalCount = items.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, filters.halaman), totalPages);
  const start = (safePage - 1) * PAGE_SIZE;

  return {
    items: items.slice(start, start + PAGE_SIZE),
    totalCount,
    page: safePage,
    pageSize: PAGE_SIZE,
    totalPages,
  };
}

export async function getProductDetailBySlug(
  mode: CatalogMode,
  slug: string,
  locale: AppLocale = "id"
): Promise<CatalogProduct | null> {
  if (!hasSupabaseEnv()) return null;

  const supabase = createPublicClient();
  const modeColumn = mode === "rent" ? "is_for_rent" : "is_for_sale";

  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("slug", slug)
    .eq("is_active", true)
    .eq(modeColumn, true)
    .maybeSingle();

  if (error || !data) return null;
  return mapProduct(data as unknown as RawProductRow, mode, locale);
}

export async function getSimilarProducts(
  mode: CatalogMode,
  categoryId: string | null,
  excludeProductId: string,
  limit = 4,
  locale: AppLocale = "id"
): Promise<CatalogProduct[]> {
  if (!hasSupabaseEnv() || !categoryId) return [];

  const supabase = createPublicClient();
  const modeColumn = mode === "rent" ? "is_for_rent" : "is_for_sale";

  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("is_active", true)
    .eq(modeColumn, true)
    .eq("category_id", categoryId)
    .neq("id", excludeProductId)
    .limit(limit);

  if (error || !data) return [];
  return (data as unknown as RawProductRow[]).map((row) =>
    mapProduct(row, mode, locale)
  );
}

export async function getActiveProductSlugs(
  mode: CatalogMode
): Promise<string[]> {
  if (!hasSupabaseEnv()) return [];

  const supabase = createPublicClient();
  const modeColumn = mode === "rent" ? "is_for_rent" : "is_for_sale";

  const { data, error } = await supabase
    .from("products")
    .select("slug")
    .eq("is_active", true)
    .eq(modeColumn, true);

  if (error || !data) return [];
  return (data as Array<{ slug: string }>).map((row) => row.slug);
}
