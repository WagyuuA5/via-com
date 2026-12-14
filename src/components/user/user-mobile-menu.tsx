"use client";

import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type NavLinkItem = {
  href: string;
  label: string;
};

type UserMobileMenuProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  navLinks: NavLinkItem[];
  pathname: string;
  isAuthenticated: boolean;
};

export function UserMobileMenu({
  open,
  onOpenChange,
  navLinks,
  pathname,
  isAuthenticated,
}: UserMobileMenuProps) {
  const t = useTranslations();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" closeLabel={t("nav.closeMenu")}>
        <SheetHeader>
          <SheetTitle>{t("common.brand")}</SheetTitle>
        </SheetHeader>

        <nav aria-label="Navigasi mobile" className="mt-4 flex flex-col gap-1">
          {navLinks.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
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
  );
}
