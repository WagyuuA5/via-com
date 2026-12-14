"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "./cart-provider";

const CartMiniSheet = dynamic(
  () => import("./cart-mini-sheet").then((m) => m.CartMiniSheet),
  { ssr: false }
);

export function CartHeaderButton() {
  const t = useTranslations("cart");
  const { totalUnits, isMiniCartOpen, setMiniCartOpen } = useCart();

  return (
    <>
      <Button
        variant="outline"
        size="icon"
        aria-label={t("openMiniCart", { count: totalUnits })}
        aria-expanded={isMiniCartOpen}
        aria-haspopup="dialog"
        className="relative"
        onClick={() => setMiniCartOpen(true)}
      >
        <ShoppingCart className="h-5 w-5" aria-hidden="true" />
        {totalUnits > 0 ? (
          <span
            data-cart-badge=""
            className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground"
          >
            {totalUnits}
          </span>
        ) : null}
      </Button>

      {isMiniCartOpen ? <CartMiniSheet /> : null}
    </>
  );
}
