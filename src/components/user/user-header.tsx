"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Link } from "@/lib/i18n/navigation";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ChevronDown,
  FileText,
  Laptop,
  Menu,
  ShieldCheck,
  Truck,
  User,
  Wrench,
} from "lucide-react";
import { ScrollHeader } from "@/components/motion/scroll-header";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CartHeaderButton } from "@/features/cart/components/cart-header-button";
import { LocaleSwitcher } from "./locale-switcher";

const UserMobileMenu = dynamic(
  () => import("./user-mobile-menu").then((m) => m.UserMobileMenu),
  { ssr: false }
);

type UserHeaderProps = {
  isAuthenticated: boolean;
};

export function UserHeader({ isAuthenticated }: UserHeaderProps) {
  const t = useTranslations();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const serviceLinks = [
    { href: "/pengantaran", label: t("nav.delivery"), icon: Truck },
    { href: "/servis", label: t("nav.service"), icon: Wrench },
    { href: "/garansi", label: t("nav.warranty"), icon: ShieldCheck },
    { href: "/penawaran", label: t("common.requestQuote"), icon: FileText },
  ];

  const navLinks = [
    { href: "/sewa", label: t("nav.rent") },
    { href: "/beli", label: t("nav.buy") },
    { href: "/pengantaran", label: t("nav.delivery") },
    { href: "/servis", label: t("nav.service") },
    { href: "/garansi", label: t("nav.warranty") },
    { href: "/kontak", label: t("nav.contact") },
  ];

  const isServiceActive = serviceLinks.some(
    (s) => pathname === s.href || pathname.startsWith(`${s.href}/`)
  );

  useEffect(() => {
    if (!servicesOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setServicesOpen(false);
    }
    function onPointerDown(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setServicesOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [servicesOpen]);

  return (
    <ScrollHeader>
      <div className="vcom-container flex h-16 items-center justify-between gap-3">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 rounded-lg text-lg font-bold tracking-tight text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-sky-600 text-primary-foreground shadow-xs">
            <Laptop className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>{t("common.brand")}</span>
        </Link>

        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-1 lg:flex"
        >
          {[
            { href: "/sewa", label: t("nav.rent") },
            { href: "/beli", label: t("nav.buy") },
          ].map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  active
                    ? "bg-surface-subtle font-semibold text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            );
          })}

          {/* Dropdown Layanan ringan & aksesibel */}
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              aria-expanded={servicesOpen}
              aria-haspopup="menu"
              onClick={() => setServicesOpen((prev) => !prev)}
              className={cn(
                "inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                isServiceActive || servicesOpen
                  ? "bg-surface-subtle font-semibold text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <span>{t("nav.services")}</span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 transition-transform duration-150",
                  servicesOpen && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>

            {servicesOpen ? (
              <div
                role="menu"
                className="vcom-elev-3 vcom-fade-up absolute left-0 top-full z-50 mt-2 w-56 rounded-2xl border border-border bg-popover p-1.5"
              >
                {serviceLinks.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      role="menuitem"
                      onClick={() => setServicesOpen(false)}
                      className={cn(
                        "flex min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        active
                          ? "bg-surface-subtle font-semibold text-primary"
                          : "text-popover-foreground hover:bg-muted"
                      )}
                    >
                      <Icon
                        className="h-4 w-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>

          {[
            { href: "/blog", label: t("nav.blog") },
            { href: "/kontak", label: t("nav.contact") },
          ].map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  active
                    ? "bg-surface-subtle font-semibold text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <LocaleSwitcher />
          <CartHeaderButton />
          <Button variant="outline" size="sm" asChild>
            <Link href={isAuthenticated ? "/akun" : "/login"}>
              <User className="h-4 w-4" aria-hidden="true" />
              <span>
                {isAuthenticated ? t("nav.account") : t("nav.login")}
              </span>
            </Link>
          </Button>
          <Button variant="primary" size="sm" asChild>
            <Link href="/penawaran">{t("common.requestQuote")}</Link>
          </Button>
        </div>

        {/* Mobile actions: keranjang + pemilih bahasa + Sheet menu (lazy) */}
        <div className="flex items-center gap-2 lg:hidden">
          <CartHeaderButton />
          <LocaleSwitcher />
          <Button
            variant="outline"
            size="icon"
            aria-label={t("nav.openMenu")}
            aria-expanded={mobileMenuOpen}
            aria-haspopup="dialog"
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </Button>
          {mobileMenuOpen ? (
            <UserMobileMenu
              open={mobileMenuOpen}
              onOpenChange={setMobileMenuOpen}
              navLinks={navLinks}
              pathname={pathname}
              isAuthenticated={isAuthenticated}
            />
          ) : null}
        </div>
      </div>
    </ScrollHeader>
  );
}
