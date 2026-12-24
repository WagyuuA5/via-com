export type CatalogMode = "rent" | "buy";

export type StockStatus = "available" | "limited" | "out_of_stock";

export type SortOption =
  | "terbaru"
  | "harga-terendah"
  | "harga-tertinggi"
  | "nama";

export type StockFilterOption = "semua" | "tersedia";

export type CatalogCategory = {
  id: string;
  slug: string;
  name: string;
  count?: number;
};

export type CatalogRentalInfo = {
  pricePerDay: number;
  pricePerMonth: number;
  minQty: number;
  minDurationDays: number;
  stockAvailable: number;
};

export type CatalogProduct = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  description: string | null;
  specs: Record<string, string>;
  images: string[];
  isForSale: boolean;
  isForRent: boolean;
  salePrice: number | null;
  stockSale: number;
  category: CatalogCategory | null;
  rental: CatalogRentalInfo | null;
  stockStatus: StockStatus;
  createdAt: string;
};

export type CatalogFilterParams = {
  q: string;
  kategori: string;
  brand: string;
  hargaMin?: number;
  hargaMaks?: number;
  stok: StockFilterOption;
  urut: SortOption;
  halaman: number;
};

export type CatalogFilterOptions = {
  categories: CatalogCategory[];
  brands: string[];
  brandCounts?: Record<string, number>;
};

export type CatalogListResult = {
  items: CatalogProduct[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};
