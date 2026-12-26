import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/env";
import { isForceEmptyDataEnabled } from "@/lib/empty-data-hook";

export type FeaturedProduct = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  images: string[];
  specs: Record<string, unknown>;
  is_for_sale: boolean;
  is_for_rent: boolean;
  sale_price: number | null;
  price_per_month: number | null;
};

export type CoverageCitySummary = {
  city: string;
  province: string;
  etaDaysMin: number;
  etaDaysMax: number;
};

export async function getFeaturedProducts(
  limit = 6
): Promise<FeaturedProduct[]> {
  if (!hasSupabaseEnv() || isForceEmptyDataEnabled()) return [];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("products")
      .select(
        "id, slug, name, brand, images, specs, is_for_sale, is_for_rent, sale_price, is_featured, featured_order, rental_items(price_per_month)"
      )
      .eq("is_active", true)
      .order("is_featured", { ascending: false })
      .order("featured_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error || !data) return [];

    type RawRow = {
      id: string;
      slug: string;
      name: string;
      brand: string;
      images: string[] | null;
      specs: Record<string, unknown> | null;
      is_for_sale: boolean;
      is_for_rent: boolean;
      sale_price: number | null;
      rental_items:
        | { price_per_month: number }
        | { price_per_month: number }[]
        | null;
    };

    return (data as unknown as RawRow[]).map((row) => {
      const rental = Array.isArray(row.rental_items)
        ? row.rental_items[0]
        : row.rental_items;

      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        brand: row.brand,
        images: row.images ?? [],
        specs: row.specs ?? {},
        is_for_sale: row.is_for_sale,
        is_for_rent: row.is_for_rent,
        sale_price: row.sale_price,
        price_per_month: rental?.price_per_month ?? null,
      };
    });
  } catch {
    return [];
  }
}

export async function getDeliveryCoverageCities(): Promise<
  CoverageCitySummary[]
> {
  if (!hasSupabaseEnv()) return [];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("delivery_zones")
      .select("city, province, eta_days_min, eta_days_max")
      .eq("is_active", true)
      .order("city", { ascending: true });

    if (error || !data) return [];

    type ZoneRow = {
      city: string;
      province: string;
      eta_days_min: number;
      eta_days_max: number;
    };

    const grouped = new Map<string, CoverageCitySummary>();

    for (const row of data as unknown as ZoneRow[]) {
      const existing = grouped.get(row.city);
      if (!existing) {
        grouped.set(row.city, {
          city: row.city,
          province: row.province,
          etaDaysMin: row.eta_days_min,
          etaDaysMax: row.eta_days_max,
        });
      } else {
        existing.etaDaysMin = Math.min(existing.etaDaysMin, row.eta_days_min);
        existing.etaDaysMax = Math.max(existing.etaDaysMax, row.eta_days_max);
      }
    }

    return Array.from(grouped.values());
  } catch {
    return [];
  }
}
