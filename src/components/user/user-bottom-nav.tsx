"use client";

import { Link } from "@/lib/i18n/navigation";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  FileText,
  Home,
  Laptop,
  User,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";

type UserBottomNavProps = {
  isAuthenticated: boolean;
};

export function UserBottomNav({ isAuthenticated }: UserBottomNavProps) {
  const t = useTranslations("nav");
  const pathname = usePathname();

  const items = [
    {
      href: "/",
      label: t("home"),
      icon: Home,
      isActive: pathname === "/",
    },
    {
      href: "/sewa",
      label: t("catalog"),
      icon: Laptop,
      isActive:
        pathname.startsWith("/sewa") || pathname.startsWith("/beli"),
    },
    {
      href: "/penawaran",
      label: t("rfq"),
      icon: FileText,
      isActive: pathname.startsWith("/penawaran"),
    },
    {
      href: "/servis",
      label: t("service"),
      icon: Wrench,
      isActive:
        pathname.startsWith("/servis") || pathname.startsWith("/garansi"),
    },
    {
      href: isAuthenticated ? "/akun" : "/login",
      label: t("account"),
      icon: User,
      isActive:
        pathname.startsWith("/akun") || pathname.startsWith("/login"),
    },
  ];

  return (
    <nav
      aria-label="Navigasi bawah mobile"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="grid h-16 grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={item.isActive ? "page" : undefined}
                className={cn(
                  "relative flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  item.isActive
                    ? "font-semibold text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-0 h-0.5 w-8 rounded-full bg-primary transition-transform duration-200",
                    item.isActive ? "scale-x-100" : "scale-x-0"
                  )}
                />
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
