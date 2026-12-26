import { z } from "zod";
import type {
  CatalogFilterParams,
  SortOption,
  StockFilterOption,
} from "./types";

const SORT_VALUES = [
  "terbaru",
  "harga-terendah",
  "harga-tertinggi",
  "nama",
] as const;

const STOCK_VALUES = ["semua", "tersedia"] as const;

function firstValue(
  raw: string | string[] | undefined
): string | undefined {
  if (Array.isArray(raw)) return raw[0];
  return raw;
}

const optionalNonNegativeNumber = z.preprocess((val) => {
  if (val === undefined || val === null || val === "") return undefined;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return Math.floor(num);
}, z.number().int().nonnegative().optional());

const pageSchema = z.preprocess((val) => {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 1) return 1;
  return Math.floor(num);
}, z.number().int().min(1).catch(1));

export const catalogSearchParamsSchema = z.object({
  q: z
    .string()
    .trim()
    .max(100)
    .catch(""),
  kategori: z
    .string()
    .trim()
    .max(300)
    .catch(""),
  brand: z
    .string()
    .trim()
    .max(300)
    .catch(""),
  tipe: z
    .string()
    .trim()
    .max(300)
    .catch(""),
  cpu: z
    .string()
    .trim()
    .max(300)
    .catch(""),
  ram: z
    .string()
    .trim()
    .max(300)
    .catch(""),
  storage: z
    .string()
    .trim()
    .max(300)
    .catch(""),
  display: z
    .string()
    .trim()
    .max(300)
    .catch(""),
  hargaMin: optionalNonNegativeNumber.catch(undefined),
  hargaMaks: optionalNonNegativeNumber.catch(undefined),
  stok: z.enum(STOCK_VALUES).catch("semua"),
  urut: z.enum(SORT_VALUES).catch("terbaru"),
  halaman: pageSchema,
});

export function parseCatalogSearchParams(
  raw: Record<string, string | string[] | undefined>
): CatalogFilterParams {
  const normalized = {
    q: firstValue(raw.q) ?? "",
    kategori: firstValue(raw.kategori) ?? "",
    brand: firstValue(raw.brand) ?? "",
    tipe: firstValue(raw.tipe) ?? "",
    cpu: firstValue(raw.cpu) ?? "",
    ram: firstValue(raw.ram) ?? "",
    storage: firstValue(raw.storage) ?? "",
    display: firstValue(raw.display) ?? "",
    hargaMin: firstValue(raw.hargaMin),
    hargaMaks: firstValue(raw.hargaMaks),
    stok: (firstValue(raw.stok) ?? "semua") as StockFilterOption,
    urut: (firstValue(raw.urut) ?? "terbaru") as SortOption,
    halaman: firstValue(raw.halaman) ?? 1,
  };

  const parsed = catalogSearchParamsSchema.safeParse(normalized);
  if (!parsed.success) {
    return {
      q: "",
      kategori: "",
      brand: "",
      hargaMin: undefined,
      hargaMaks: undefined,
      stok: "semua",
      urut: "terbaru",
      halaman: 1,
    };
  }

  const data = parsed.data;
  if (
    data.hargaMin !== undefined &&
    data.hargaMaks !== undefined &&
    data.hargaMin > data.hargaMaks
  ) {
    return {
      ...data,
      hargaMin: data.hargaMaks,
      hargaMaks: data.hargaMin,
    };
  }

  return data;
}
