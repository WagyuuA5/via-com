"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "./cart-provider";

type AddToCartButtonProps = {
  productId: string;
  disabled?: boolean;
};

export function AddToCartButton({
  productId,
  disabled = false,
}: AddToCartButtonProps) {
  const t = useTranslations("cart");
  const { addItem, setMiniCartOpen } = useCart();
  const [added, setAdded] = useState(false);

  const handleClick = () => {
    addItem(productId, 1);
    setAdded(true);
    setMiniCartOpen(true);
    setTimeout(() => setAdded(false), 1800);
  };

  return (
    <Button
      type="button"
      variant="primary"
      size="lg"
      disabled={disabled}
      onClick={handleClick}
      className="flex-1"
    >
      {added ? (
        <>
          <Check className="h-4 w-4" aria-hidden="true" />
          <span>{t("addedFeedback")}</span>
        </>
      ) : (
        <>
          <ShoppingCart className="h-4 w-4" aria-hidden="true" />
          <span>{disabled ? t("outOfStockBtn") : t("addToCartBtn")}</span>
        </>
      )}
    </Button>
  );
}
