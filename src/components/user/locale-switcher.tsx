"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";
import { LOCALE_COOKIE_NAME, type AppLocale } from "@/lib/constants";
import { usePathname, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

type LocaleSwitcherProps = {
  className?: string;
  mode?: "dropdown" | "inline";
};

function FlagIcon({ code }: { code: AppLocale }) {
  if (code === "id") {
    return (
      <svg
        viewBox="0 0 22 15"
        width={22}
        height={15}
        className="h-[15px] w-[22px] shrink-0 rounded-[2px] ring-1 ring-black/10"
        aria-hidden="true"
      >
        <rect width="22" height="7.5" fill="#dc2626" />
        <rect y="7.5" width="22" height="7.5" fill="#ffffff" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 22 15"
      width={22}
      height={15}
      className="h-[15px] w-[22px] shrink-0 rounded-[2px] ring-1 ring-black/10"
      aria-hidden="true"
    >
      <rect width="22" height="15" fill="#1d4ed8" />
      <path d="M0 0L22 15M22 0L0 15" stroke="#ffffff" strokeWidth="2.6" />
      <path d="M11 0V15M0 7.5H22" stroke="#ffffff" strokeWidth="4.2" />
      <path d="M11 0V15M0 7.5H22" stroke="#dc2626" strokeWidth="2.2" />
    </svg>
  );
}

/**
 * Pemilih Bahasa Navbar (Bagian 2):
 * - Bendera SVG 22×15 px, teks "ID" atau "EN" bobot 600, panah dropdown.
 */
export function LocaleSwitcher({
  className,
  mode = "dropdown",
}: LocaleSwitcherProps) {
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [open]);

  function switchLocale(nextLocale: AppLocale) {
    setOpen(false);
    if (nextLocale === locale) return;
    document.cookie = `${LOCALE_COOKIE_NAME}=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
    const suffix =
      typeof window !== "undefined"
        ? `${window.location.search}${window.location.hash}`
        : "";
    router.replace(`${pathname}${suffix}`, { locale: nextLocale });
  }

  if (mode === "inline") {
    return (
      <div
        role="group"
        aria-label={`${locale.toUpperCase()} — ${t("switchLanguage")}`}
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#f8f9fa] p-1",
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
                "inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-semibold uppercase transition-colors",
                active
                  ? "bg-[#0A3D91] text-white"
                  : "text-[#475569] hover:text-[#0B1220]"
              )}
            >
              <FlagIcon code={item} />
              <span>{item.toUpperCase()}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        data-locale-trigger=""
        aria-label={`${locale.toUpperCase()} — ${t("switchLanguage")}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-[#0B1220] transition-colors hover:bg-[#F5F8FD] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <FlagIcon code={locale} />
        <span className="font-semibold uppercase">{locale}</span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 text-[#475569] transition-transform duration-200",
            open && "rotate-180"
          )}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="menu"
          className="vcom-dropdown-enter absolute top-full right-0 z-50 mt-2 w-32 rounded-[10px] border border-[#E2E8F0] bg-white p-1 shadow-[0_2px_12px_rgba(17,24,39,0.08)]"
        >
          {(["id", "en"] as const).map((item) => (
            <button
              key={item}
              type="button"
              role="menuitemradio"
              aria-checked={locale === item}
              onClick={() => switchLocale(item)}
              className={cn(
                "flex min-h-[38px] w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 text-sm font-semibold transition-colors",
                locale === item
                  ? "bg-[#F5F8FD] text-[#0A3D91]"
                  : "text-[#475569] hover:bg-[#F5F8FD] hover:text-[#0A3D91]"
              )}
            >
              <FlagIcon code={item} />
              <span>{item.toUpperCase()}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
