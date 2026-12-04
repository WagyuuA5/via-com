"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerAction } from "../actions";
import { registerSchema, type RegisterInput } from "../schemas";

export function RegisterForm() {
  const t = useTranslations("auth");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      companyName: "",
      phone: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = (values: RegisterInput) => {
    setFeedback(null);
    startTransition(async () => {
      const result = await registerAction(values);
      if (!result.success) {
        setFeedback({
          type: "error",
          message: result.message ?? t("genericError"),
        });
        return;
      }
      setFeedback({
        type: "success",
        message: result.message ?? t("emailVerifiedInfo"),
      });
      reset();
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
          htmlFor="register-fullname"
          className="block text-sm font-medium text-foreground"
        >
          {t("fullNameLabel")}
        </label>
        <input
          id="register-fullname"
          type="text"
          autoComplete="name"
          placeholder={t("fullNamePlaceholder")}
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          {...register("fullName")}
        />
        {errors.fullName ? (
          <p className="text-xs text-destructive">{errors.fullName.message}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="register-company"
          className="block text-sm font-medium text-foreground"
        >
          {t("companyNameLabel")}
        </label>
        <input
          id="register-company"
          type="text"
          autoComplete="organization"
          placeholder={t("companyNamePlaceholder")}
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          {...register("companyName")}
        />
        {errors.companyName ? (
          <p className="text-xs text-destructive">
            {errors.companyName.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="register-phone"
          className="block text-sm font-medium text-foreground"
        >
          {t("phoneLabel")}
        </label>
        <input
          id="register-phone"
          type="tel"
          autoComplete="tel"
          placeholder={t("phonePlaceholder")}
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          {...register("phone")}
        />
        {errors.phone ? (
          <p className="text-xs text-destructive">{errors.phone.message}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="register-email"
          className="block text-sm font-medium text-foreground"
        >
          {t("emailLabel")}
        </label>
        <input
          id="register-email"
          type="email"
          autoComplete="email"
          placeholder={t("emailPlaceholder")}
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          {...register("email")}
        />
        {errors.email ? (
          <p className="text-xs text-destructive">{errors.email.message}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="register-password"
          className="block text-sm font-medium text-foreground"
        >
          {t("passwordLabel")}
        </label>
        <input
          id="register-password"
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
          htmlFor="register-confirm-password"
          className="block text-sm font-medium text-foreground"
        >
          {t("confirmPasswordLabel")}
        </label>
        <input
          id="register-confirm-password"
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
        {isPending ? t("registerLoading") : t("registerButton")}
      </button>
    </form>
  );
}
