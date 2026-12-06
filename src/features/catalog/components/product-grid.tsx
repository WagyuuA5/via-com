import type { CatalogMode, CatalogProduct } from "../types";
import { EmptyState } from "./empty-state";
import { ProductCard } from "./product-card";

type ProductGridProps = {
  items: CatalogProduct[];
  mode: CatalogMode;
  whatsappNumber?: string;
};

export function ProductGrid({ items, mode, whatsappNumber }: ProductGridProps) {
  const basePath = mode === "rent" ? "/sewa" : "/beli";

  if (items.length === 0) {
    return <EmptyState basePath={basePath} whatsappNumber={whatsappNumber} />;
  }

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((product) => (
        <ProductCard key={product.id} product={product} mode={mode} />
      ))}
    </div>
  );
}
