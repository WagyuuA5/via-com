"use client";

import { useState } from "react";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Search } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type UserMobileMenuProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pathname: string;
  isAuthenticated: boolean;
};

export function UserMobileMenu({
  open,
  onOpenChange,
  pathname,
  isAuthenticated,
}: UserMobileMenuProps) {
  const t = useTranslations();
  const locale = useLocale();
  const isEn = locale === "en";
  const router = useRouter();
  const [query, setQuery] = useState("");

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    onOpenChange(false);
    router.push(`/cari?q=${encodeURIComponent(q)}`);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" closeLabel={t("nav.closeMenu")}>
        <SheetHeader>
          <SheetTitle>{t("common.brand")}</SheetTitle>
        </SheetHeader>

        {/* Pencarian Mobile */}
        <form onSubmit={onSearch} role="search" className="mt-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isEn ? "Search products or news..." : "Cari produk atau berita..."}
              className="h-11 w-full rounded-full border border-border bg-surface-muted pr-4 pl-10 text-sm text-foreground focus:border-primary focus:bg-white focus:outline-none"
            />
          </div>
        </form>

        <nav aria-label="Navigasi mobile" className="mt-3 flex flex-col gap-1">
          <Accordion type="multiple" idPrefix="mobile-nav" className="w-full">
            <AccordionItem value="company">
              <AccordionTrigger className="py-3 text-sm font-semibold">
                {isEn ? "Company" : "Perusahaan"}
              </AccordionTrigger>
              <AccordionContent>
                <div className="flex flex-col gap-1 pb-2 pl-2">
                  <SheetClose asChild>
                    <Link
                      href="/tentang"
                      className="flex min-h-[40px] items-center rounded-lg px-2 text-sm text-foreground hover:bg-muted"
                    >
                      {isEn ? "Profile & Vision" : "Profil & Visi Misi"}
                    </Link>
                  </SheetClose>
                  <SheetClose asChild>
                    <Link
                      href="/tentang#klien"
                      className="flex min-h-[40px] items-center rounded-lg px-2 text-sm text-foreground hover:bg-muted"
                    >
                      {isEn ? "Clients" : "Klien"}
                    </Link>
                  </SheetClose>
                  <SheetClose asChild>
                    <Link
                      href="/tentang#testimoni"
                      className="flex min-h-[40px] items-center rounded-lg px-2 text-sm text-foreground hover:bg-muted"
                    >
                      {isEn ? "Testimonials" : "Testimoni"}
                    </Link>
                  </SheetClose>
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="services">
              <AccordionTrigger className="py-3 text-sm font-semibold">
                {t("nav.services")}
              </AccordionTrigger>
              <AccordionContent>
                <div className="flex flex-col gap-1 pb-2 pl-2">
                  {[
                    { href: "/sewa", label: t("nav.rent") },
                    { href: "/beli", label: t("nav.buy") },
                    { href: "/pengantaran", label: t("nav.delivery") },
                    { href: "/servis", label: t("nav.service") },
                    { href: "/garansi", label: t("nav.warranty") },
                    { href: "/penawaran", label: t("common.requestQuote") },
                  ].map((item) => (
                    <SheetClose asChild key={item.href}>
                      <Link
                        href={item.href}
                        className={cn(
                          "flex min-h-[40px] items-center rounded-lg px-2 text-sm",
                          pathname === item.href
                            ? "font-semibold text-primary"
                            : "text-foreground hover:bg-muted"
                        )}
                      >
                        {item.label}
                      </Link>
                    </SheetClose>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>

          <SheetClose asChild>
            <Link
              href="/blog"
              className="flex min-h-[44px] items-center rounded-xl px-2 text-sm font-semibold text-foreground hover:bg-muted"
            >
              {isEn ? "News & Guides" : "Berita & Panduan"}
            </Link>
          </SheetClose>

          <SheetClose asChild>
            <Link
              href="/kontak"
              className="flex min-h-[44px] items-center rounded-xl px-2 text-sm font-semibold text-foreground hover:bg-muted"
            >
              {t("nav.contact")}
            </Link>
          </SheetClose>
        </nav>

        <div className="mt-auto flex flex-col gap-2.5 border-t border-border pt-4">
          <SheetClose asChild>
            <Button variant="gradient" asChild className="w-full">
              <Link href="/kontak">
                {isEn ? "Contact Us" : "Hubungi Kami"}
              </Link>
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
