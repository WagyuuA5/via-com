import { z } from "zod";
import type { PrivacyRequestStatus } from "./types";

export const profileUpdateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter.")
    .max(120, "Nama lengkap maksimal 120 karakter."),
  phone: z
    .string()
    .trim()
    .max(30, "Nomor telepon maksimal 30 karakter.")
    .optional()
    .or(z.literal("")),
  companyName: z
    .string()
    .trim()
    .max(150, "Nama perusahaan maksimal 150 karakter.")
    .optional()
    .or(z.literal("")),
  jobTitle: z
    .string()
    .trim()
    .max(100, "Jabatan maksimal 100 karakter.")
    .optional()
    .or(z.literal("")),
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Kata sandi saat ini wajib diisi."),
    newPassword: z
      .string()
      .min(8, "Kata sandi baru minimal 8 karakter.")
      .max(128, "Kata sandi baru maksimal 128 karakter."),
    confirmPassword: z.string().min(1, "Konfirmasi kata sandi wajib diisi."),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Konfirmasi kata sandi baru tidak cocok.",
    path: ["confirmPassword"],
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    message: "Kata sandi baru harus berbeda dari kata sandi saat ini.",
    path: ["newPassword"],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const changeEmailSchema = z.object({
  newEmail: z
    .string()
    .trim()
    .email("Masukkan alamat email yang valid.")
    .max(160, "Email terlalu panjang."),
});

export const privacyRequestSchema = z.object({
  type: z.enum(["export", "delete"]),
  note: z
    .string()
    .trim()
    .max(1000, "Catatan maksimal 1000 karakter.")
    .optional()
    .or(z.literal("")),
});

export type PrivacyStatusMeta = {
  labelId: string;
  labelEn: string;
  variant: "secondary" | "default" | "success" | "destructive";
};

export function getPrivacyStatusMeta(
  status: PrivacyRequestStatus
): PrivacyStatusMeta {
  switch (status) {
    case "open":
      return { labelId: "Diterima", labelEn: "Open", variant: "secondary" };
    case "in_review":
      return {
        labelId: "Sedang Ditinjau",
        labelEn: "In Review",
        variant: "default",
      };
    case "done":
      return { labelId: "Selesai", labelEn: "Done", variant: "success" };
    case "rejected":
      return {
        labelId: "Ditolak",
        labelEn: "Rejected",
        variant: "destructive",
      };
  }
}
