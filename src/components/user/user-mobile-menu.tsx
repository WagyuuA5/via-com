"use client";

import { useState } from "react";
import Image from "next/image";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Mail, Search } from "lucide-react";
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
import { LocaleSwitcher } from "./locale-switcher";

type UserMobileMenuProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pathname: string;
  isAuthenticated: boolean;
};

/**
 * Panel Geser Mobile & Tablet (< 1200 px):
 * Memuat pencarian, sakelar bahasa ID/EN, dan akordeon Perusahaan & Layanan.
 */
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
          <SheetTitle className="flex items-center">
            <Image
              src="/brand/logo-wordmark.png"
              alt={t("common.brand")}
              width={1200}
              height={179}
              className="h-6 w-auto object-contain"
            />
          </SheetTitle>
        </SheetHeader>

        {/* Pencarian & Bahasa di dalam panel (< 1200 px) */}
        <div className="mt-4 space-y-3">
          <form onSubmit={onSearch} role="search" className="relative">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isEn ? "Search..." : "Cari..."}
              className="h-[40px] w-full rounded-full border border-[#E2E8F0] bg-[#f8f9fa] pr-10 pl-4 text-sm text-[#0B1220] placeholder:text-[#64748B] focus:border-[#0A3D91] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              aria-label={isEn ? "Search" : "Cari"}
              className="absolute top-1/2 right-1 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#0A3D91]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B]">
              {isEn ? "Language" : "Bahasa"}
            </span>
            <LocaleSwitcher mode="inline" />
          </div>
        </div>

        <nav aria-label="Navigasi mobile" className="mt-3 flex flex-col gap-1">
          <Accordion type="multiple" idPrefix="mobile-nav" className="w-full">
            <AccordionItem value="company">
              <AccordionTrigger className="py-3 text-[15px] font-medium text-[#0B1220]">
                {isEn ? "Company" : "Perusahaan"}
              </AccordionTrigger>
              <AccordionContent>
                <div className="flex flex-col gap-1 pb-2 pl-2">
                  <SheetClose asChild>
                    <Link
                      href="/tentang"
                      className="flex min-h-[40px] items-center rounded-lg px-2 text-sm text-[#475569] hover:bg-[#F5F8FD] hover:text-[#0A3D91]"
                    >
                      {isEn ? "Profile" : "Profil"}
                    </Link>
                  </SheetClose>
                  <SheetClose asChild>
                    <Link
                      href="/tentang#visi-misi"
                      className="flex min-h-[40px] items-center rounded-lg px-2 text-sm text-[#475569] hover:bg-[#F5F8FD] hover:text-[#0A3D91]"
                    >
                      {isEn ? "Vision & Mission" : "Visi Misi"}
                    </Link>
                  </SheetClose>
                  <SheetClose asChild>
                    <Link
                      href="/klien"
                      className="flex min-h-[40px] items-center rounded-lg px-2 text-sm text-[#475569] hover:bg-[#F5F8FD] hover:text-[#0A3D91]"
                    >
                      {isEn ? "Clients" : "Klien"}
                    </Link>
                  </SheetClose>
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="services">
              <AccordionTrigger className="py-3 text-[15px] font-medium text-[#0B1220]">
                {t("nav.services")}
              </AccordionTrigger>
              <AccordionContent>
                <div className="flex flex-col gap-1 pb-2 pl-2">
                  {[
                    { href: "/sewa", label: isEn ? "Rental" : "Sewa" },
                    { href: "/beli", label: isEn ? "Sales" : "Jual" },
                    { href: "/servis", label: isEn ? "Service" : "Servis" },
                    { href: "/garansi", label: isEn ? "Warranty" : "Garansi" },
                    { href: "/pengantaran", label: isEn ? "Delivery" : "Pengantaran" },
                  ].map((item) => (
                    <SheetClose asChild key={item.href}>
                      <Link
                        href={item.href}
                        className={cn(
                          "flex min-h-[40px] items-center rounded-lg px-2 text-sm",
                          pathname === item.href
                            ? "font-semibold text-[#0A3D91]"
                            : "text-[#475569] hover:bg-[#F5F8FD] hover:text-[#0A3D91]"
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
              href="/sewa"
              className="flex min-h-[44px] items-center rounded-xl px-2 text-[15px] font-medium text-[#0B1220] hover:bg-[#F5F8FD]"
            >
              {isEn ? "Products" : "Produk"}
            </Link>
          </SheetClose>

          <SheetClose asChild>
            <Link
              href="/blog"
              className="flex min-h-[44px] items-center rounded-xl px-2 text-[15px] font-medium text-[#0B1220] hover:bg-[#F5F8FD]"
            >
              {isEn ? "News" : "Berita"}
            </Link>
          </SheetClose>
        </nav>

        <div className="mt-auto flex flex-col gap-2.5 border-t border-[#E2E8F0] pt-4">
          <SheetClose asChild>
            <Link
              href="/kontak"
              className="vcom-cta-gradient inline-flex h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[15px] font-semibold text-[#061B45] shadow-[0_6px_16px_rgba(10,61,145,0.22)]"
            >
              <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isEn ? "Contact Us" : "Hubungi Kami"}</span>
            </Link>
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
