import { z } from "zod";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export const operatingHoursSchema = z
  .object({
    days: z
      .array(z.number().int().min(1).max(7))
      .min(1, "Pilih minimal 1 hari operasional.")
      .max(7),
    open: z.string().regex(TIME_RE, "Format jam buka harus HH:MM (24 jam)."),
    close: z.string().regex(TIME_RE, "Format jam tutup harus HH:MM (24 jam)."),
    timezone: z
      .enum(["Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura"])
      .default("Asia/Jakarta"),
    note: z.string().trim().max(80).optional(),
  })
  .refine((v) => v.close > v.open, {
    message: "Jam tutup harus lebih besar dari jam buka.",
    path: ["close"],
  });
