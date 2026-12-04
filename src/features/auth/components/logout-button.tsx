"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { logoutAction } from "../actions";
import { cn } from "@/lib/utils";

type LogoutButtonProps = {
  className?: string;
};

export function LogoutButton({ className }: LogoutButtonProps) {
  const t = useTranslations("auth");

  return (
    <form action={logoutAction}>
      <button
        type="submit"
        className={cn(
          "inline-flex items-center gap-2 rounded-xl border border-border px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus:ring-2 focus:ring-primary/20 focus:outline-none",
          className
        )}
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        <span>{t("logoutButton")}</span>
      </button>
    </form>
  );
}
