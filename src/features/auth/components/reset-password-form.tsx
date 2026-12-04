"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { resetPasswordAction } from "../actions";
import { resetPasswordSchema, type ResetPasswordInput } from "../schemas";

export function ResetPasswordForm() {
  const t = useTranslations("auth");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = (values: ResetPasswordInput) => {
    setFeedback(null);
    startTransition(async () => {
      const result = await resetPasswordAction(values);
      if (!result.success) {
        setFeedback({
          type: "error",
          message: result.message ?? t("genericError"),
        });
        return;
      }
      setFeedback({
        type: "success",
        message: result.message ?? t("resetSuccessInfo"),
      });
      if (result.redirectTo) {
        router.push(result.redirectTo);
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={
            feedback.type === "error"
              ? "rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
              : "rounded-xl border border-primary/30 bg-surface-subtle px-4 py-3 text-sm text-foreground"
          }
        >
          {feedback.message}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label
          htmlFor="reset-password"
          className="block text-sm font-medium text-foreground"
        >
          {t("newPasswordLabel")}
        </label>
        <input
          id="reset-password"
          type="password"
          autoComplete="new-password"
          placeholder={t("passwordPlaceholder")}
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          {...register("password")}
        />
        {errors.password ? (
          <p className="text-xs text-destructive">{errors.password.message}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="reset-confirm-password"
          className="block text-sm font-medium text-foreground"
        >
          {t("confirmPasswordLabel")}
        </label>
        <input
          id="reset-confirm-password"
          type="password"
          autoComplete="new-password"
          placeholder={t("confirmPasswordPlaceholder")}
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
        className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus:ring-2 focus:ring-primary/30 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? t("resetLoading") : t("resetButton")}
      </button>
    </form>
  );
}
