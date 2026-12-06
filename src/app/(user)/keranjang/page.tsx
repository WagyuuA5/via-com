import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CartPageClient } from "@/features/cart/components/cart-page-client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("cart");
  return {
    title: t("title"),
  };
}

export default async function KeranjangPage() {
  const t = await getTranslations("cart");

  return (
    <section className="vcom-container py-10 md:py-14">
      <header className="mb-8 space-y-1.5">
        <h1 className="vcom-h1 font-bold text-foreground">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </header>
      <CartPageClient />
    </section>
  );
}
