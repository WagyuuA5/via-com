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
  FileText,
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
      label: isEn ? "Profile & Vision" : "Profil & Visi Misi",
      icon: Building2,
    },
    {
      href: "/tentang#klien",
      label: isEn ? "Clients" : "Klien",
      icon: Users,
    },
    {
      href: "/tentang#testimoni",
      label: isEn ? "Testimonials" : "Testimoni",
      icon: FileText,
    },
  ];

  const serviceLinks = [
    { href: "/sewa", label: t("nav.rent"), icon: Laptop },
    { href: "/beli", label: t("nav.buy"), icon: ShoppingBag },
    { href: "/pengantaran", label: t("nav.delivery"), icon: Truck },
    { href: "/servis", label: t("nav.service"), icon: Wrench },
    { href: "/garansi", label: t("nav.warranty"), icon: ShieldCheck },
    { href: "/penawaran", label: t("common.requestQuote"), icon: FileText },
  ];

  const isCompanyActive = pathname === "/tentang";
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
      <div className="vcom-container flex h-16 items-center justify-between gap-2 xl:gap-3">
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
            className="h-5 w-auto max-w-[115px] object-contain sm:h-6 sm:max-w-[165px]"
          />
        </Link>

        {/* Desktop Navigation (Perusahaan, Layanan, Produk, Berita, Kontak) */}
        <nav
          ref={navRef}
          aria-label="Navigasi utama"
          className="hidden items-center gap-0.5 lg:flex"
        >
          {/* Dropdown Perusahaan */}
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
                "inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors xl:px-3 xl:text-sm",
                isCompanyActive || openDropdown === "company"
                  ? "bg-surface-subtle text-primary"
                  : "text-foreground/85 hover:bg-muted hover:text-primary"
              )}
            >
              <Building2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{isEn ? "Company" : "Perusahaan"}</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-200",
                  openDropdown === "company" && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>

            {openDropdown === "company" ? (
              <div
                role="menu"
                className="vcom-dropdown-enter vcom-elev-3 absolute top-full left-0 z-50 mt-2 w-56 rounded-2xl border border-border bg-card p-1.5"
              >
                {companyLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      role="menuitem"
                      onClick={() => setOpenDropdown(null)}
                      className="flex min-h-[40px] items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-subtle hover:text-primary"
                    >
                      <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* Dropdown Layanan */}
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
                "inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors xl:px-3 xl:text-sm",
                isServiceActive || openDropdown === "services"
                  ? "bg-surface-subtle text-primary"
                  : "text-foreground/85 hover:bg-muted hover:text-primary"
              )}
            >
              <Briefcase className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{t("nav.services")}</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-200",
                  openDropdown === "services" && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>

            {openDropdown === "services" ? (
              <div
                role="menu"
                className="vcom-dropdown-enter vcom-elev-3 absolute top-full left-0 z-50 mt-2 w-60 rounded-2xl border border-border bg-card p-1.5"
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
                      onClick={() => setOpenDropdown(null)}
                      className={cn(
                        "flex min-h-[40px] items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors",
                        active
                          ? "bg-surface-subtle font-semibold text-primary"
                          : "text-foreground hover:bg-surface-subtle hover:text-primary"
                      )}
                    >
                      <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>

          <Link
            href="/sewa"
            className={cn(
              "inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors xl:px-3 xl:text-sm",
              pathname === "/sewa" || pathname === "/beli"
                ? "bg-surface-subtle text-primary"
                : "text-foreground/85 hover:bg-muted hover:text-primary"
            )}
          >
            <Laptop className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>{isEn ? "Products" : "Produk"}</span>
          </Link>

          <Link
            href="/blog"
            className={cn(
              "inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors xl:px-3 xl:text-sm",
              pathname === "/blog" || pathname.startsWith("/blog/")
                ? "bg-surface-subtle text-primary"
                : "text-foreground/85 hover:bg-muted hover:text-primary"
            )}
          >
            <Newspaper className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>{isEn ? "News" : "Berita"}</span>
          </Link>

          <Link
            href="/kontak"
            className={cn(
              "inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors xl:px-3 xl:text-sm",
              pathname === "/kontak"
                ? "bg-surface-subtle text-primary"
                : "text-foreground/85 hover:bg-muted hover:text-primary"
            )}
          >
            <Mail className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>{t("nav.contact")}</span>
          </Link>
        </nav>

        {/* Right Actions: Search pill, Flags, Cart, Login, Gradient CTA */}
        <div className="flex items-center gap-1.5 xl:gap-2">
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            className="relative hidden xl:block"
          >
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label={isEn ? "Search products and articles" : "Cari produk dan artikel"}
              placeholder={isEn ? "Search..." : "Cari..."}
              className="h-9 w-28 rounded-full border border-border bg-surface-muted/80 pr-2.5 pl-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:bg-white focus:outline-none focus:ring-2 focus:ring-ring/30 2xl:w-36"
            />
          </form>

          <LocaleSwitcher className="hidden sm:inline-flex" />
          <CartHeaderButton />

          <Button
            variant="ghost"
            size="icon"
            asChild
            className="hidden lg:inline-flex"
            aria-label={isAuthenticated ? t("nav.account") : t("nav.login")}
          >
            <Link href={isAuthenticated ? "/akun" : "/login"}>
              <User className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>

          <Button
            variant="gradient"
            size="sm"
            asChild
            className="hidden shrink-0 whitespace-nowrap lg:inline-flex"
          >
            <Link href="/kontak">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? "Contact Us" : "Hubungi Kami"}</span>
            </Link>
          </Button>

          <LocaleSwitcher className="sm:hidden" />

          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label={t("nav.openMenu")}
            aria-expanded={mobileOpen}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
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
