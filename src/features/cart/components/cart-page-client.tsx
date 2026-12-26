"use client";

import { useEffect, useState, useTransition } from "react";
import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  ArrowRight,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRupiah } from "@/features/catalog/utils";
import { SITE_CONFIG } from "@/lib/site-config";
import { hydrateCartAction } from "../actions";
import { MAX_QTY_PER_ITEM, MAX_TOTAL_CART_UNITS } from "../reducer";
import type { HydratedCartItem } from "../types";
import { useCart } from "./cart-provider";

export function CartPageClient() {
  const t = useTranslations("cart");
  const { items, totalUnits, hydrated, updateQty, removeItem } = useCart();
  const [serverItems, setServerItems] = useState<HydratedCartItem[]>([]);
  const [isPending, startTransition] = useTransition();
  const [loadedOnce, setLoadedOnce] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    if (items.length === 0) {
      setServerItems([]);
      setLoadedOnce(true);
      return;
    }

    startTransition(async () => {
      const fresh = await hydrateCartAction(items);
      setServerItems(fresh);
      setLoadedOnce(true);
    });
  }, [items, hydrated]);

  if (!hydrated || (!loadedOnce && isPending)) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center space-y-4 py-14 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-subtle text-primary">
            <ShoppingCart className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold text-foreground">
              {t("emptyTitle")}
            </h2>
            <p className="mx-auto max-w-md text-sm text-muted-foreground">
              {t("emptyDesc")}
            </p>
          </div>
          <Button variant="primary" size="md" asChild>
            <Link href="/beli">{t("browseBuyCatalog")}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const hasUnavailable = serverItems.some((item) => !item.isAvailable);
  const subtotal = serverItems.reduce(
    (sum, item) => sum + (item.isAvailable ? item.salePrice * item.qty : 0),
    0
  );

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-8">
        {hasUnavailable ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-warning/40 bg-warning-subtle/60 px-4 py-3 text-sm text-warning-foreground"
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{t("unavailableBanner")}</span>
          </div>
        ) : null}

        {serverItems.map((item) => (
          <Card key={item.productId}>
            <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
              <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-xl bg-surface-subtle sm:h-20 sm:w-28">
                <Image
                  src={item.image}
                  alt={item.name}
                  fill
                  sizes="(max-width: 640px) 100vw, 112px"
                  className="object-cover"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                {item.slug ? (
                  <Link
                    href={`/beli/${item.slug}`}
                    className="font-semibold text-foreground hover:text-primary"
                  >
                    {item.name}
                  </Link>
                ) : (
                  <p className="font-semibold text-foreground">{item.name}</p>
                )}

                <p className="text-sm font-bold tabular-nums text-primary">
                  {formatRupiah(item.salePrice)}
                </p>

                {!item.isAvailable ? (
                  <p className="text-xs font-medium text-destructive">
                    {item.unavailableReason === "insufficient_stock"
                      ? t("insufficientStock", { stock: item.stockSale })
                      : t("itemUnavailable")}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                <div className="flex items-center gap-2">
                  <div
                    className="inline-flex items-center rounded-xl border border-border"
                    role="group"
                    aria-label={`Jumlah ${item.name}`}
                  >
                    <button
                      type="button"
                      onClick={() => updateQty(item.productId, item.qty - 1)}
                      aria-label="Kurangi jumlah"
                      className="flex h-11 w-11 items-center justify-center text-foreground hover:bg-muted cursor-pointer rounded-l-xl"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="flex h-11 w-10 items-center justify-center border-x border-border text-sm font-semibold tabular-nums">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.productId, item.qty + 1)}
                      disabled={
                        item.qty >= MAX_QTY_PER_ITEM ||
                        totalUnits >= MAX_TOTAL_CART_UNITS ||
                        (item.stockSale > 0 && item.qty >= item.stockSale)
                      }
                      aria-label="Tambah jumlah"
                      className="flex h-11 w-11 items-center justify-center text-foreground hover:bg-muted disabled:opacity-40 cursor-pointer rounded-r-xl"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeItem(item.productId)}
                    aria-label={t("removeItem")}
                  >
                    <Trash2
                      className="h-4 w-4 text-destructive"
                      aria-hidden="true"
                    />
                  </Button>
                </div>

                <p className="text-sm font-bold tabular-nums text-foreground">
                  {formatRupiah(item.salePrice * item.qty)}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Ringkasan */}
      <div className="lg:col-span-4">
        <Card className="sticky top-24">
          <CardContent className="space-y-4 p-6">
            <h2 className="text-base font-bold text-foreground">
              {t("summaryTitle")}
            </h2>
            <Separator />
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  {t("totalUnitsLabel")}
                </span>
                <span className="font-medium tabular-nums text-foreground">
                  {totalUnits} unit
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{t("subtotal")}</span>
                <span className="text-lg font-bold tabular-nums text-primary">
                  {formatRupiah(subtotal)}
                </span>
              </div>
            </div>

            {SITE_CONFIG.pricesIncludeTax !== null ? (
              <p className="text-xs text-muted-foreground">
                {SITE_CONFIG.pricesIncludeTax
                  ? t("taxIncludedNote")
                  : t("taxExcludedNote")}
              </p>
            ) : null}

            <p className="text-xs text-muted-foreground">
              {t("shippingCalculatedAtCheckout")}
            </p>

            {hasUnavailable ? (
              <Button variant="primary" size="lg" disabled className="w-full">
                {t("checkoutBtn")}
              </Button>
            ) : (
              <Button variant="primary" size="lg" asChild className="w-full">
                <Link href="/checkout">
                  <span>{t("checkoutBtn")}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
