export type CartItem = {
  productId: string;
  qty: number;
};

export type HydratedCartItem = {
  productId: string;
  qty: number;
  slug: string;
  name: string;
  brand: string;
  image: string;
  salePrice: number;
  stockSale: number;
  isAvailable: boolean;
  unavailableReason: "not_found" | "inactive" | "out_of_stock" | "insufficient_stock" | null;
};
