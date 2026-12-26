"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock } from "lucide-react";
import { TurnstileField } from "@/components/shared/turnstile-field";
import {
  adminRegisterSchema,
  adminResetPasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  type AdminRegisterInput,
  type AdminResetPasswordInput,
  type ForgotPasswordInput,
  type LoginInput,
} from "@/features/auth/schemas";
import {
  adminForgotPasswordAction,
  adminLoginAction,
  adminRegisterWithInviteAction,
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
          placeholder="admin@viacomputama.com"
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-[#0A3D91] focus:ring-2 focus:ring-[#0A3D91]/20 focus:outline-none"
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
            className="text-xs font-medium text-[#0A3D91] hover:underline"
          >
            Lupa kata sandi?
          </Link>
        </div>
        <input
          id="admin-login-password"
          type="password"
          autoComplete="current-password"
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-[#0A3D91] focus:ring-2 focus:ring-[#0A3D91]/20 focus:outline-none"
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
        className="w-full rounded-xl bg-[#061B45] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0A3D91] disabled:opacity-60"
      >
        {isPending ? "Memverifikasi..." : "Masuk & Lanjut Verifikasi MFA"}
      </button>
    </form>
  );
}

export function AdminInviteRegisterForm({
  token,
  lockedEmail,
}: {
  token: string;
  lockedEmail: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string>("");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AdminRegisterInput>({
    resolver: zodResolver(adminRegisterSchema),
    defaultValues: {
      token,
      fullName: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = (values: AdminRegisterInput) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    startTransition(async () => {
      const result = await adminRegisterWithInviteAction(
        { ...values, token },
        captchaToken || undefined
      );
      if (!result.success) {
        setErrorMessage(
          result.message ?? "Pendaftaran gagal diproses. Silakan coba lagi."
        );
        return;
      }
      if (result.redirectTo) {
        router.push(result.redirectTo);
        router.refresh();
        return;
      }
      setSuccessMessage(
        result.message ??
          "Tautan verifikasi email telah dikirim. Periksa kotak masuk Anda."
      );
    });
  };

  if (successMessage) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="rounded-xl border border-emerald-500/35 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900"
        >
          {successMessage}
        </div>
        <p className="text-center text-xs text-[#475569]">
          Sudah memverifikasi email?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#0A3D91] hover:underline"
          >
            Masuk ke Admin Via Computama
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <input type="hidden" {...register("token")} value={token} />

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {errorMessage}
        </div>
      ) : null}

      {/* Email berasal dari undangan (tampil terkunci, tidak dikirim dari form) */}
      <div className="space-y-1.5">
        <label
          htmlFor="admin-invite-email"
          className="flex items-center justify-between text-sm font-medium text-[#0B1220]"
        >
          <span>Email Undangan</span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#475569]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Terkunci</span>
          </span>
        </label>
        <input
          id="admin-invite-email"
          type="email"
          value={lockedEmail}
          readOnly
          disabled
          aria-readonly="true"
          className="w-full cursor-not-allowed rounded-xl border border-[#CBD5E1] bg-[#F1F5F9] px-3.5 py-2.5 text-sm font-medium text-[#334155]"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="admin-invite-name"
          className="block text-sm font-medium text-[#0B1220]"
        >
          Nama Admin
        </label>
        <input
          id="admin-invite-name"
          type="text"
          autoComplete="name"
          placeholder="Nama lengkap pengelola"
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-[#0B1220] focus:border-[#0A3D91] focus:ring-2 focus:ring-[#0A3D91]/20 focus:outline-none"
          {...register("fullName")}
        />
        {errors.fullName ? (
          <p className="text-xs text-destructive">{errors.fullName.message}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="admin-invite-password"
          className="block text-sm font-medium text-[#0B1220]"
        >
          Kata Sandi
        </label>
        <input
          id="admin-invite-password"
          type="password"
          autoComplete="new-password"
          placeholder="Minimal 12 karakter"
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-[#0B1220] focus:border-[#0A3D91] focus:ring-2 focus:ring-[#0A3D91]/20 focus:outline-none"
          {...register("password")}
        />
        <p className="text-xs text-[#64748B]">
          Wajib minimal 12 karakter (disarankan kombinasi huruf, angka, dan
          simbol).
        </p>
        {errors.password ? (
          <p className="text-xs text-destructive">{errors.password.message}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="admin-invite-confirm"
          className="block text-sm font-medium text-[#0B1220]"
        >
          Konfirmasi Kata Sandi
        </label>
        <input
          id="admin-invite-confirm"
          type="password"
          autoComplete="new-password"
          placeholder="Ketik ulang kata sandi"
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-[#0B1220] focus:border-[#0A3D91] focus:ring-2 focus:ring-[#0A3D91]/20 focus:outline-none"
          {...register("confirmPassword")}
        />
        {errors.confirmPassword ? (
          <p className="text-xs text-destructive">
            {errors.confirmPassword.message}
          </p>
        ) : null}
      </div>

      <TurnstileField onVerify={setCaptchaToken} />

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-[#061B45] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0A3D91] disabled:opacity-60"
      >
        {isPending ? "Mendaftarkan..." : "Daftar & Kirim Verifikasi Email"}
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
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800"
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
          placeholder="admin@viacomputama.com"
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-[#0A3D91] focus:ring-2 focus:ring-[#0A3D91]/20 focus:outline-none"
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
        className="w-full rounded-xl bg-[#061B45] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0A3D91] disabled:opacity-60"
      >
        {isPending ? "Mengirim..." : "Kirim Tautan Pemulihan"}
      </button>

      <p className="text-center text-xs text-muted-foreground">
        <Link href="/login" className="font-medium text-[#0A3D91] hover:underline">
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
  } = useForm<AdminResetPasswordInput>({
    resolver: zodResolver(adminResetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = (values: AdminResetPasswordInput) => {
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
          Kata Sandi Baru (Minimal 12 Karakter)
        </label>
        <input
          id="admin-reset-password"
          type="password"
          autoComplete="new-password"
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-[#0A3D91] focus:ring-2 focus:ring-[#0A3D91]/20 focus:outline-none"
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
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-[#0A3D91] focus:ring-2 focus:ring-[#0A3D91]/20 focus:outline-none"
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
        className="w-full rounded-xl bg-[#061B45] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0A3D91] disabled:opacity-60"
      >
        {isPending ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
      </button>
    </form>
  );
}
