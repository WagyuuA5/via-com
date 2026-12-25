"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { TurnstileField } from "@/components/shared/turnstile-field";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type ResetPasswordInput,
} from "@/features/auth/schemas";
import {
  adminForgotPasswordAction,
  adminLoginAction,
  adminResetPasswordAction,
} from "@/features/auth/admin-actions";

export function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") ?? undefined;

  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string>("");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = (values: LoginInput) => {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await adminLoginAction(
        values,
        nextPath,
        captchaToken || undefined
      );
      if (!result.success) {
        setErrorMessage(result.message ?? "Email atau kata sandi tidak valid.");
        return;
      }
      router.push(result.redirectTo ?? "/");
      router.refresh();
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label
          htmlFor="admin-login-email"
          className="block text-sm font-medium text-foreground"
        >
          Email Admin
        </label>
        <input
          id="admin-login-email"
          type="email"
          autoComplete="email"
          placeholder="admin@v-com.id"
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          {...register("email")}
        />
        {errors.email ? (
          <p className="text-xs text-destructive">{errors.email.message}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="admin-login-password"
            className="block text-sm font-medium text-foreground"
          >
            Kata Sandi
          </label>
          <Link
            href="/lupa-password"
            className="text-xs font-medium text-primary hover:underline"
          >
            Lupa kata sandi?
          </Link>
        </div>
        <input
          id="admin-login-password"
          type="password"
          autoComplete="current-password"
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          {...register("password")}
        />
        {errors.password ? (
          <p className="text-xs text-destructive">{errors.password.message}</p>
        ) : null}
      </div>

      <TurnstileField onVerify={setCaptchaToken} />

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95 disabled:opacity-60"
      >
        {isPending ? "Memverifikasi..." : "Masuk ke Via Computama Admin"}
      </button>
    </form>
  );
}

export function AdminForgotPasswordForm() {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string>("");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = (values: ForgotPasswordInput) => {
    setFeedback(null);
    startTransition(async () => {
      const result = await adminForgotPasswordAction(
        values,
        captchaToken || undefined
      );
      setFeedback({
        ok: result.success,
        message:
          result.message ??
          "Jika akun admin terdaftar, tautan pemulihan telah dikirim.",
      });
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {feedback ? (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label
          htmlFor="admin-forgot-email"
          className="block text-sm font-medium text-foreground"
        >
          Email Admin
        </label>
        <input
          id="admin-forgot-email"
          type="email"
          autoComplete="email"
          placeholder="admin@v-com.id"
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          {...register("email")}
        />
        {errors.email ? (
          <p className="text-xs text-destructive">{errors.email.message}</p>
        ) : null}
      </div>

      <TurnstileField onVerify={setCaptchaToken} />

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95 disabled:opacity-60"
      >
        {isPending ? "Mengirim..." : "Kirim Tautan Pemulihan"}
      </button>

      <p className="text-center text-xs text-muted-foreground">
        <Link href="/login" className="font-medium text-primary hover:underline">
          Kembali ke halaman masuk
        </Link>
      </p>
    </form>
  );
}

export function AdminResetPasswordForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = (values: ResetPasswordInput) => {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await adminResetPasswordAction(values);
      if (!result.success) {
        setErrorMessage(result.message ?? "Gagal memperbarui kata sandi.");
        return;
      }
      router.push(result.redirectTo ?? "/");
      router.refresh();
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label
          htmlFor="admin-reset-password"
          className="block text-sm font-medium text-foreground"
        >
          Kata Sandi Baru
        </label>
        <input
          id="admin-reset-password"
          type="password"
          autoComplete="new-password"
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          {...register("password")}
        />
        {errors.password ? (
          <p className="text-xs text-destructive">{errors.password.message}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="admin-reset-confirm"
          className="block text-sm font-medium text-foreground"
        >
          Konfirmasi Kata Sandi Baru
        </label>
        <input
          id="admin-reset-confirm"
          type="password"
          autoComplete="new-password"
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          {...register("confirmPassword")}
        />
        {errors.confirmPassword ? (
          <p className="text-xs text-destructive">
            {errors.confirmPassword.message}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95 disabled:opacity-60"
      >
        {isPending ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
      </button>
    </form>
  );
}
