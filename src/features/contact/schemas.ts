import { z } from "zod";

export const MIN_CONTACT_FILL_MS = 2500;

export const contactMessageSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(120, "Nama maksimal 120 karakter."),
  email: z
    .string()
    .trim()
    .email("Masukkan alamat email yang valid.")
    .max(160, "Email maksimal 160 karakter."),
  phone: z
    .string()
    .trim()
    .max(30, "Nomor telepon maksimal 30 karakter.")
    .optional()
    .or(z.literal("")),
  company: z
    .string()
    .trim()
    .max(150, "Nama perusahaan maksimal 150 karakter.")
    .optional()
    .or(z.literal("")),
  subject: z
    .string()
    .trim()
    .min(3, "Subjek minimal 3 karakter.")
    .max(160, "Subjek maksimal 160 karakter."),
  message: z
    .string()
    .trim()
    .min(10, "Isi pesan minimal 10 karakter.")
    .max(2000, "Isi pesan maksimal 2000 karakter."),
  website: z.string().max(200).optional().default(""),
  startedAt: z.number().int().positive(),
});

export type ContactMessageInput = z.infer<typeof contactMessageSchema>;

export type ContactSubmitResult = {
  success: boolean;
  rateLimited?: boolean;
  message: string;
  fieldErrors?: Record<string, string>;
};
