"use client";

import { useLocale, useTranslations } from "next-intl";
import { Globe } from "lucide-react";
import { LOCALE_COOKIE_NAME, type AppLocale } from "@/lib/constants";
import { usePathname, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

type LocaleSwitcherProps = {
  className?: string;
};

export function LocaleSwitcher({ className }: LocaleSwitcherProps) {
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("nav");

  function switchLocale(nextLocale: AppLocale) {
    if (nextLocale === locale) return;
    document.cookie = `${LOCALE_COOKIE_NAME}=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
    const suffix =
      typeof window !== "undefined"
        ? `${window.location.search}${window.location.hash}`
        : "";
    router.replace(`${pathname}${suffix}`, { locale: nextLocale });
  }

  return (
    <div
      role="group"
      aria-label={t("switchLanguage")}
      className={cn(
        "inline-flex min-h-[44px] items-center gap-0.5 rounded-xl border border-border bg-background p-1",
        className
      )}
    >
      <Globe
        className="mx-1.5 h-3.5 w-3.5 text-muted-foreground"
        aria-hidden="true"
      />
      {(["id", "en"] as const).map((item) => {
        const active = locale === item;
        return (
          <button
            key={item}
            type="button"
            onClick={() => switchLocale(item)}
            aria-pressed={active}
            className={cn(
              "min-h-[34px] rounded-lg px-2 text-xs font-semibold uppercase transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none cursor-pointer",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {item}
          </button>
        );
      })}
    </div>
  );
}
