"use client";

import { useEffect, useState } from "react";
import { Link } from "@/lib/i18n/navigation";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Laptop, Menu, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { CartHeaderButton } from "@/features/cart/components/cart-header-button";
import { LocaleSwitcher } from "./locale-switcher";

type UserHeaderProps = {
  isAuthenticated: boolean;
};

export function UserHeader({ isAuthenticated }: UserHeaderProps) {
  const t = useTranslations();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navLinks = [
    { href: "/sewa", label: t("nav.rent") },
    { href: "/beli", label: t("nav.buy") },
    { href: "/pengantaran", label: t("nav.delivery") },
    { href: "/servis", label: t("nav.service") },
    { href: "/garansi", label: t("nav.warranty") },
    { href: "/kontak", label: t("nav.contact") },
  ];

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b transition-all duration-150",
        scrolled
          ? "border-border bg-background/95 shadow-xs backdrop-blur"
          : "border-border/60 bg-background/85 backdrop-blur"
      )}
    >
      <div className="vcom-container flex h-16 items-center justify-between gap-3">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 text-lg font-bold tracking-tight text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none rounded-lg"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Laptop className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>{t("common.brand")}</span>
        </Link>

        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-1 lg:flex"
        >
          {navLinks.map((item) => {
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

        {/* Mobile actions: keranjang + pemilih bahasa + Sheet menu */}
        <div className="flex items-center gap-2 lg:hidden">
          <CartHeaderButton />
          <LocaleSwitcher />
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label={t("nav.openMenu")}
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" closeLabel={t("nav.closeMenu")}>
              <SheetHeader>
                <SheetTitle>{t("common.brand")}</SheetTitle>
              </SheetHeader>

              <nav
                aria-label="Navigasi mobile"
                className="mt-4 flex flex-col gap-1"
              >
                {navLinks.map((item) => {
                  const active =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                  return (
                    <SheetClose asChild key={item.href}>
                      <Link
                        href={item.href}
                        className={cn(
                          "flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-medium transition-colors",
                          active
                            ? "bg-surface-subtle font-semibold text-primary"
                            : "text-foreground hover:bg-muted"
                        )}
                      >
                        {item.label}
                      </Link>
                    </SheetClose>
                  );
                })}
              </nav>

              <div className="mt-auto flex flex-col gap-2.5 border-t border-border pt-4">
                <SheetClose asChild>
                  <Button variant="primary" asChild className="w-full">
                    <Link href="/penawaran">{t("common.requestQuote")}</Link>
                  </Button>
                </SheetClose>
                <SheetClose asChild>
                  <Button variant="outline" asChild className="w-full">
                    <Link href={isAuthenticated ? "/akun" : "/login"}>
                      {isAuthenticated ? t("nav.account") : t("nav.login")}
                    </Link>
                  </Button>
                </SheetClose>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
