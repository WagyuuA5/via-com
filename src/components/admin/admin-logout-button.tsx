"use client";

import { useTransition } from "react";
import { adminLogoutAction } from "@/features/auth/admin-actions";
import { cn } from "@/lib/utils";

export function AdminLogoutButton({ className }: { className?: string }) {
  const [isPending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => startTransition(() => adminLogoutAction())}
      className={cn(
        "rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted disabled:opacity-60",
        className
      )}
    >
      {isPending ? "Keluar..." : "Keluar"}
    </button>
  );
}
