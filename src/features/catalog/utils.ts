import type {
  CatalogFilterParams,
  CatalogMode,
  StockStatus,
} from "./types";

const rupiahsFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) {
    return rupiahsFormatter.format(0);
  }
  return rupiahsFormatter.format(Math.round(amount));
}

export function getStockStatus(
  mode: CatalogMode,
  isForSale: boolean,
  isForRent: boolean,
  stockAvailable: number | null | undefined
): StockStatus {
  if (mode === "rent") {
    if (!isForRent) return "out_of_stock";
    const qty = stockAvailable ?? 0;
    if (qty <= 0) return "out_of_stock";
    if (qty <= 5) return "limited";
    return "available";
  }

  if (!isForSale) return "out_of_stock";
  if (stockAvailable !== undefined && stockAvailable !== null) {
    if (stockAvailable <= 0) return "out_of_stock";
    if (stockAvailable <= 3) return "limited";
  }
  return "available";
}

export function normalizeSpecs(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (typeof val === "string" && val.trim().length > 0 && val.trim() !== "-") {
      result[key] = val.trim();
    }
  }
  return result;
}

export function summarizeSpecs(specs: Record<string, string>): string {
  const priorityKeys = ["cpu", "ram", "storage", "display"];
  return priorityKeys
    .map((key) => specs[key])
    .filter((v): v is string => Boolean(v))
    .slice(0, 3)
    .join(" · ");
}

export function buildCatalogUrl(
  basePath: "/sewa" | "/beli",
  params: Partial<CatalogFilterParams>
): string {
  const sp = new URLSearchParams();

  if (params.q && params.q.trim()) sp.set("q", params.q.trim());
  if (params.kategori) sp.set("kategori", params.kategori);
  if (params.brand) sp.set("brand", params.brand);
  if (params.tipe) sp.set("tipe", params.tipe);
  if (params.cpu) sp.set("cpu", params.cpu);
  if (params.ram) sp.set("ram", params.ram);
  if (params.storage) sp.set("storage", params.storage);
  if (params.display) sp.set("display", params.display);
  if (params.hargaMin !== undefined) {
    sp.set("hargaMin", String(params.hargaMin));
  }
  if (params.hargaMaks !== undefined) {
    sp.set("hargaMaks", String(params.hargaMaks));
  }
  if (params.stok && params.stok !== "semua") sp.set("stok", params.stok);
  if (params.urut && params.urut !== "terbaru") sp.set("urut", params.urut);
  if (params.halaman && params.halaman > 1) {
    sp.set("halaman", String(params.halaman));
  }

  const query = sp.toString();
  return query ? `${basePath}?${query}` : basePath;
}
