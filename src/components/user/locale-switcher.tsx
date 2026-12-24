"use client";

import { useLocale, useTranslations } from "next-intl";
import { LOCALE_COOKIE_NAME, type AppLocale } from "@/lib/constants";
import { usePathname, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

type LocaleSwitcherProps = {
  className?: string;
};

function FlagIcon({ code }: { code: AppLocale }) {
  if (code === "id") {
    return (
      <svg
        viewBox="0 0 20 14"
        className="h-3 w-4 shrink-0 rounded-[2px] ring-1 ring-black/10"
        aria-hidden="true"
      >
        <rect width="20" height="7" fill="#dc2626" />
        <rect y="7" width="20" height="7" fill="#ffffff" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 20 14"
      className="h-3 w-4 shrink-0 rounded-[2px] ring-1 ring-black/10"
      aria-hidden="true"
    >
      <rect width="20" height="14" fill="#1d4ed8" />
      <path d="M0 0L20 14M20 0L0 14" stroke="#ffffff" strokeWidth="2.4" />
      <path d="M10 0V14M0 7H20" stroke="#ffffff" strokeWidth="4" />
      <path d="M10 0V14M0 7H20" stroke="#dc2626" strokeWidth="2" />
    </svg>
  );
}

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
        "inline-flex min-h-[40px] items-center gap-0.5 rounded-full border border-border bg-background p-0.5",
        className
      )}
    >
      {(["id", "en"] as const).map((item) => {
        const active = locale === item;
        return (
          <button
            key={item}
            type="button"
            onClick={() => switchLocale(item)}
            aria-pressed={active}
            className={cn(
              "inline-flex min-h-[34px] items-center gap-1 rounded-full px-2.5 text-xs font-semibold uppercase transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none cursor-pointer",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <FlagIcon code={item} />
            <span>{item}</span>
          </button>
        );
      })}
    </div>
  );
}
