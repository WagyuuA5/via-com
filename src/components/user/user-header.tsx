"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Link, usePathname, useRouter } from "@/lib/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  Briefcase,
  Building2,
  ChevronDown,
  Compass,
  Laptop,
  Mail,
  Menu,
  Newspaper,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
  User,
  Users,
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
  isAuthenticated?: boolean;
};

type DropdownKey = "company" | "services" | null;

/**
 * Navbar Utama Via Computer (Tahap 2 — Bagian 2 & 8.2):
 * Tinggi 76 px, lengket, blur 12 px setelah scroll > 8 px.
 * Urutan kiri ke kanan (>= 1200 px):
 * 1) Logo 28 px
 * 2) Menu 15 px/500 (ikon 16 px #0A3D91, celah 8 px, jarak antar item 28 px):
 *    Perusahaan (Profil, Visi Misi, Klien -> /klien), Layanan (Sewa, Jual, Servis, Garansi, Pengantaran), Produk, Berita
 * 3) Bahasa (SVG 22×15 px + ID/EN 600 + panah)
 * 4) Kolom "Cari..." (200×40 px pil #f8f9fa, ikon primary di kanan)
 * 5) Keranjang & Masuk (40 px)
 * 6) Tombol "Hubungi Kami" (160×40 px pil gradien cta 90°, teks #061B45 15 px/600, satu baris, hover naik 2 px)
 * Di bawah 1200 px: hamburger dengan panel geser berakordeon (pencarian & bahasa masuk panel).
 */
export function UserHeader({ isAuthenticated = false }: UserHeaderProps) {
  const t = useTranslations();
  const locale = useLocale();
  const isEn = locale === "en";
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<DropdownKey>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const navRef = useRef<HTMLElement | null>(null);

  const companyLinks = [
    {
      href: "/tentang",
      label: isEn ? "Profile" : "Profil",
      icon: Building2,
    },
    {
      href: "/tentang#visi-misi",
      label: isEn ? "Vision & Mission" : "Visi Misi",
      icon: Compass,
    },
    {
      href: "/klien",
      label: isEn ? "Clients" : "Klien",
      icon: Users,
    },
  ];

  const serviceLinks = [
    { href: "/sewa", label: isEn ? "Rental" : "Sewa", icon: Laptop },
    { href: "/beli", label: isEn ? "Sales" : "Jual", icon: ShoppingBag },
    { href: "/servis", label: isEn ? "Service" : "Servis", icon: Wrench },
    { href: "/garansi", label: isEn ? "Warranty" : "Garansi", icon: ShieldCheck },
    { href: "/pengantaran", label: isEn ? "Delivery" : "Pengantaran", icon: Truck },
  ];

  const isCompanyActive = pathname === "/tentang" || pathname === "/klien";
  const isServiceActive = serviceLinks.some(
    (s) => pathname === s.href || pathname.startsWith(`${s.href}/`)
  );

  useEffect(() => {
    if (!openDropdown) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenDropdown(null);
    }
    function onPointerDown(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [openDropdown]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchTerm.trim();
    if (!q) return;
    router.push(`/cari?q=${encodeURIComponent(q)}`);
  }

  return (
    <ScrollHeader>
      <div className="vcom-container flex h-full items-center justify-between gap-2 min-[1320px]:gap-4">
        {/* 1. Logo wordmark (tinggi 28 px) */}
        <Link
          href="/"
          aria-label="Via Computer"
          className="flex shrink-0 items-center rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Image
            src="/images/via-computer-logo.png"
            alt="Via Computer"
            width={1008}
            height={135}
            priority
            className="h-[24px] w-auto object-contain sm:h-[28px]"
          />
        </Link>

        {/* 2. Menu Desktop (>= 1200 px) — tanpa item Hubungi */}
        <nav
          ref={navRef}
          aria-label="Navigasi utama"
          className="hidden items-center gap-5 min-[1200px]:flex min-[1320px]:gap-[28px]"
        >
          {/* Perusahaan */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openDropdown === "company"}
              aria-haspopup="menu"
              onClick={() =>
                setOpenDropdown((prev) =>
                  prev === "company" ? null : "company"
                )
              }
              className={cn(
                "inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap text-[15px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                isCompanyActive || openDropdown === "company"
                  ? "text-[#0A3D91]"
                  : "text-[#0B1220] hover:text-[#0A3D91]"
              )}
            >
              <Building2 className="h-4 w-4 shrink-0 text-[#0A3D91]" aria-hidden="true" />
              <span>{isEn ? "Company" : "Perusahaan"}</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 text-[#475569] transition-transform duration-200",
                  openDropdown === "company" && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>

            {openDropdown === "company" ? (
              <div
                role="menu"
                className="vcom-dropdown-enter absolute top-full left-0 z-50 mt-2 w-52 rounded-[10px] border border-[#E2E8F0] bg-white p-1.5 shadow-[0_2px_12px_rgba(17,24,39,0.08)]"
              >
                {companyLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={item.href === "/klien" ? false : undefined}
                      role="menuitem"
                      onClick={() => setOpenDropdown(null)}
                      className="flex min-h-[40px] items-center gap-2.5 rounded-[8px] px-3 text-sm font-medium text-[#0B1220] transition-colors hover:bg-[#F5F8FD] hover:text-[#0A3D91]"
                    >
                      <Icon className="h-4 w-4 text-[#0A3D91]" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* Layanan */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openDropdown === "services"}
              aria-haspopup="menu"
              onClick={() =>
                setOpenDropdown((prev) =>
                  prev === "services" ? null : "services"
                )
              }
              className={cn(
                "inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap text-[15px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                isServiceActive || openDropdown === "services"
                  ? "text-[#0A3D91]"
                  : "text-[#0B1220] hover:text-[#0A3D91]"
              )}
            >
              <Briefcase className="h-4 w-4 shrink-0 text-[#0A3D91]" aria-hidden="true" />
              <span>{t("nav.services")}</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 text-[#475569] transition-transform duration-200",
                  openDropdown === "services" && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>

            {openDropdown === "services" ? (
              <div
                role="menu"
                className="vcom-dropdown-enter absolute top-full left-0 z-50 mt-2 w-56 rounded-[10px] border border-[#E2E8F0] bg-white p-1.5 shadow-[0_2px_12px_rgba(17,24,39,0.08)]"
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
                      prefetch={item.href === "/klien" ? false : undefined}
                      role="menuitem"
                      onClick={() => setOpenDropdown(null)}
                      className={cn(
                        "flex min-h-[40px] items-center gap-2.5 rounded-[8px] px-3 text-sm font-medium transition-colors",
                        active
                          ? "bg-[#F5F8FD] font-semibold text-[#0A3D91]"
                          : "text-[#0B1220] hover:bg-[#F5F8FD] hover:text-[#0A3D91]"
                      )}
                    >
                      <Icon className="h-4 w-4 text-[#0A3D91]" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* Produk */}
          <Link
            href="/sewa"
            className={cn(
              "inline-flex h-10 items-center gap-2 whitespace-nowrap text-[15px] font-medium transition-colors",
              pathname === "/sewa" || pathname === "/beli"
                ? "text-[#0A3D91]"
                : "text-[#0B1220] hover:text-[#0A3D91]"
            )}
          >
            <Laptop className="h-4 w-4 shrink-0 text-[#0A3D91]" aria-hidden="true" />
            <span>{isEn ? "Products" : "Produk"}</span>
          </Link>

          {/* Berita */}
          <Link
            href="/blog"
            className={cn(
              "inline-flex h-10 items-center gap-2 whitespace-nowrap text-[15px] font-medium transition-colors",
              pathname === "/blog" || pathname.startsWith("/blog/")
                ? "text-[#0A3D91]"
                : "text-[#0B1220] hover:text-[#0A3D91]"
            )}
          >
            <Newspaper className="h-4 w-4 shrink-0 text-[#0A3D91]" aria-hidden="true" />
            <span>{isEn ? "News" : "Berita"}</span>
          </Link>
        </nav>

        {/* 3–6. Bahasa, Cari..., Keranjang, Masuk, Hubungi Kami (>= 1200 px) */}
        <div className="flex shrink-0 items-center gap-2.5">
          <LocaleSwitcher className="hidden min-[1200px]:block" />

          {/* 4. Kolom "Cari..." (200×40 px pil #f8f9fa, ikon primary di kanan) */}
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            className="relative hidden min-[1200px]:block"
          >
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label={isEn ? "Search products and articles" : "Cari produk dan artikel"}
              placeholder={isEn ? "Search..." : "Cari..."}
              className="h-[40px] w-[172px] rounded-full border border-[#E2E8F0] bg-[#f8f9fa] pr-10 pl-4 text-sm text-[#0B1220] placeholder:text-[#64748B] focus:border-[#0A3D91] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0A3D91]/20 min-[1320px]:w-[200px]"
            />
            <button
              type="submit"
              aria-label={isEn ? "Submit search" : "Cari"}
              className="absolute top-1/2 right-1 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#0A3D91] hover:bg-[#F5F8FD]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          {/* 5. Keranjang & Masuk (40 px) */}
          <CartHeaderButton />

          <Button
            variant="outline"
            size="icon"
            asChild
            className="hidden h-10 w-10 min-h-[40px] min-w-[40px] rounded-full border-[#E2E8F0] p-0 min-[1200px]:inline-flex"
            aria-label={isAuthenticated ? t("nav.account") : t("nav.login")}
          >
            <Link href={isAuthenticated ? "/akun" : "/login"}>
              <User className="h-[18px] w-[18px] text-[#0A3D91]" aria-hidden="true" />
            </Link>
          </Button>

          {/* 6. Tombol "Hubungi Kami" (160×40 px pil gradien cta 90°, teks #061B45 15 px/600, satu baris, hover naik 2 px) */}
          <Link
            href="/kontak"
            className="vcom-cta-gradient hidden h-[40px] min-w-[156px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[15px] font-semibold text-[#061B45] shadow-[0_6px_16px_rgba(10,61,145,0.22)] transition-transform duration-200 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none min-[1200px]:inline-flex"
          >
            <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isEn ? "Contact Us" : "Hubungi Kami"}</span>
          </Link>

          {/* Hamburger (< 1200 px) */}
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 min-h-[40px] min-w-[40px] rounded-full border-[#E2E8F0] p-0 min-[1200px]:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label={t("nav.openMenu")}
            aria-expanded={mobileOpen}
          >
            <Menu className="h-5 w-5 text-[#0A3D91]" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {mobileOpen ? (
        <UserMobileMenu
          open={mobileOpen}
          onOpenChange={setMobileOpen}
          pathname={pathname}
          isAuthenticated={isAuthenticated}
        />
      ) : null}
    </ScrollHeader>
  );
}
