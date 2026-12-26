import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(8, "Kata sandi minimal 8 karakter."),
});

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Nama lengkap minimal 2 karakter.")
      .max(100, "Nama lengkap terlalu panjang."),
    companyName: z
      .string()
      .trim()
      .max(120, "Nama perusahaan terlalu panjang.")
      .optional()
      .or(z.literal("")),
    phone: z
      .string()
      .trim()
      .max(25, "Nomor telepon terlalu panjang.")
      .optional()
      .or(z.literal("")),
    email: z.string().trim().email("Format email tidak valid."),
    password: z
      .string()
      .min(8, "Kata sandi minimal 8 karakter.")
      .max(72, "Kata sandi maksimal 72 karakter."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi kata sandi tidak cocok.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Kata sandi baru minimal 8 karakter.")
      .max(72, "Kata sandi maksimal 72 karakter."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi kata sandi tidak cocok.",
    path: ["confirmPassword"],
  });

export const adminRegisterSchema = z
  .object({
    token: z
      .string()
      .trim()
      .regex(/^[0-9a-f]{64}$/i, "Token undangan tidak valid."),
    fullName: z
      .string()
      .trim()
      .min(2, "Nama admin minimal 2 karakter.")
      .max(100, "Nama admin terlalu panjang."),
    password: z
      .string()
      .min(12, "Kata sandi admin minimal 12 karakter.")
      .max(72, "Kata sandi maksimal 72 karakter."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi kata sandi tidak cocok.",
    path: ["confirmPassword"],
  });

export const adminResetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(12, "Kata sandi baru admin minimal 12 karakter.")
      .max(72, "Kata sandi maksimal 72 karakter."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi kata sandi tidak cocok.",
    path: ["confirmPassword"],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type AdminRegisterInput = z.infer<typeof adminRegisterSchema>;
export type AdminResetPasswordInput = z.infer<typeof adminResetPasswordSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
