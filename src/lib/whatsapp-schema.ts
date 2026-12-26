import { z } from "zod";
import { normalizeWhatsAppNumber } from "./whatsapp";

export const whatsappContactItemSchema = z.object({
  id: z.string().trim().min(1).max(40),
  label: z.string().trim().min(1, "Label wajib diisi").max(50),
  number: z
    .string()
    .trim()
    .refine((val) => normalizeWhatsAppNumber(val) !== null, {
      message: "Nomor WhatsApp tidak valid (10–15 digit, format 08/62/+62)",
    })
    .transform((val) => normalizeWhatsAppNumber(val) as string),
  role: z.string().trim().max(80).default(""),
  active: z.boolean(),
  order: z.number().int().min(0).max(99),
});

export const whatsappContactsSchema = z
  .array(whatsappContactItemSchema)
  .max(5, "Maksimal 5 kontak WhatsApp");
