"use client";

import { useEffect, useState, useTransition } from "react";
import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { ShoppingCart, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRupiah } from "@/features/catalog/utils";
import { hydrateCartAction } from "../actions";
import type { HydratedCartItem } from "../types";
import { useCart } from "./cart-provider";

export function CartHeaderButton() {
  const t = useTranslations("cart");
  const {
    items,
    totalUnits,
    isMiniCartOpen,
    setMiniCartOpen,
    removeItem,
  } = useCart();

  const [hydratedItems, setHydratedItems] = useState<HydratedCartItem[]>([]);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!isMiniCartOpen) return;
    if (items.length === 0) {
      setHydratedItems([]);
      return;
    }
    startTransition(async () => {
      const fresh = await hydrateCartAction(items);
      setHydratedItems(fresh);
    });
  }, [isMiniCartOpen, items]);

  const subtotal = hydratedItems.reduce(
    (sum, item) => sum + (item.isAvailable ? item.salePrice * item.qty : 0),
    0
  );

  return (
    <Sheet open={isMiniCartOpen} onOpenChange={setMiniCartOpen}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={t("openMiniCart", { count: totalUnits })}
          className="relative"
        >
          <ShoppingCart className="h-5 w-5" aria-hidden="true" />
          {totalUnits > 0 ? (
            <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">
              {totalUnits}
            </span>
          ) : null}
        </Button>
      </SheetTrigger>

      <SheetContent side="right" className="flex flex-col">
        <SheetHeader>
          <SheetTitle>
            {t("title")} ({totalUnits})
          </SheetTitle>
        </SheetHeader>

        <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {t("emptyShort")}
            </p>
          ) : isPending && hydratedItems.length === 0 ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : (
            hydratedItems.map((item) => (
              <div
                key={item.productId}
                className="flex items-start gap-3 rounded-xl border border-border p-3"
              >
                <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-subtle">
                  <Image
                    src={item.image}
                    alt={item.name}
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="line-clamp-2 text-xs font-semibold text-foreground">
                    {item.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.qty} × {formatRupiah(item.salePrice)}
                  </p>
                  {!item.isAvailable ? (
                    <p className="text-[11px] font-medium text-destructive">
                      {t("itemUnavailable")}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(item.productId)}
                  aria-label={t("removeItem")}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="mt-auto space-y-3 border-t border-border pt-4">
          {items.length > 0 ? (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{t("subtotal")}</span>
              <span className="font-bold tabular-nums text-foreground">
                {formatRupiah(subtotal)}
              </span>
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <SheetClose asChild>
              <Button variant="primary" asChild className="w-full">
                <Link href="/keranjang">{t("viewCartBtn")}</Link>
              </Button>
            </SheetClose>
            {items.length > 0 ? (
              <SheetClose asChild>
                <Button variant="outline" asChild className="w-full">
                  <Link href="/checkout">{t("checkoutBtn")}</Link>
                </Button>
              </SheetClose>
            ) : null}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
