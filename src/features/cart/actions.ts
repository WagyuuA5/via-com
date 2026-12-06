"use server";

import { hasSupabaseEnv } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { sanitizeCartItems } from "./reducer";
import type { CartItem, HydratedCartItem } from "./types";

const FALLBACK_IMAGE = "/images/laptop-placeholder.svg";

export async function hydrateCartAction(
  rawItems: CartItem[]
): Promise<HydratedCartItem[]> {
  const items = sanitizeCartItems(rawItems);
  if (items.length === 0 || !hasSupabaseEnv()) return [];

  const supabase = createPublicClient();
  const ids = items.map((i) => i.productId);

  const { data } = await supabase
    .from("products")
    .select(
      "id, slug, name, brand, images, sale_price, stock_sale, is_active, is_for_sale"
    )
    .in("id", ids);

  type DbRow = {
    id: string;
    slug: string;
    name: string;
    brand: string;
    images: string[] | null;
    sale_price: number | null;
    stock_sale: number;
    is_active: boolean;
    is_for_sale: boolean;
  };

  const map = new Map<string, DbRow>();
  for (const row of (data ?? []) as unknown as DbRow[]) {
    map.set(row.id, row);
  }

  return items.map((item) => {
    const db = map.get(item.productId);
    if (!db) {
      return {
        productId: item.productId,
        qty: item.qty,
        slug: "",
        name: "Produk tidak ditemukan",
        brand: "",
        image: FALLBACK_IMAGE,
        salePrice: 0,
        stockSale: 0,
        isAvailable: false,
        unavailableReason: "not_found",
      };
    }

    if (!db.is_active || !db.is_for_sale || db.sale_price === null) {
      return {
        productId: db.id,
        qty: item.qty,
        slug: db.slug,
        name: db.name,
        brand: db.brand,
        image: db.images?.[0] || FALLBACK_IMAGE,
        salePrice: Number(db.sale_price ?? 0),
        stockSale: db.stock_sale,
        isAvailable: false,
        unavailableReason: "inactive",
      };
    }

    if (db.stock_sale <= 0) {
      return {
        productId: db.id,
        qty: item.qty,
        slug: db.slug,
        name: db.name,
        brand: db.brand,
        image: db.images?.[0] || FALLBACK_IMAGE,
        salePrice: Number(db.sale_price),
        stockSale: 0,
        isAvailable: false,
        unavailableReason: "out_of_stock",
      };
    }

    if (item.qty > db.stock_sale) {
      return {
        productId: db.id,
        qty: item.qty,
        slug: db.slug,
        name: db.name,
        brand: db.brand,
        image: db.images?.[0] || FALLBACK_IMAGE,
        salePrice: Number(db.sale_price),
        stockSale: db.stock_sale,
        isAvailable: false,
        unavailableReason: "insufficient_stock",
      };
    }

    return {
      productId: db.id,
      qty: item.qty,
      slug: db.slug,
      name: db.name,
      brand: db.brand,
      image: db.images?.[0] || FALLBACK_IMAGE,
      salePrice: Number(db.sale_price),
      stockSale: db.stock_sale,
      isAvailable: true,
      unavailableReason: null,
    };
  });
}
