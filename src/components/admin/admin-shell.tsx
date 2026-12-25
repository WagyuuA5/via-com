"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Box,
  FileText,
  FolderTree,
  HardDrive,
  LayoutDashboard,
  Lock,
  Mail,
  Menu,
  MessageSquare,
  Package,
  Rocket,
  Settings,
  Shield,
  ShieldCheck,
  Star,
  Truck,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminLogoutButton } from "@/components/admin/admin-logout-button";
import { useAdminMode, useAdminPath } from "@/components/admin/admin-surface-context";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const INACTIVITY_WARN_MS = 28 * 60 * 1000; // Peringatan di menit ke-28
const INACTIVITY_LOGOUT_MS = 30 * 60 * 1000; // Auto-logout di menit ke-30

type NavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  soon?: boolean;
};

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "Ringkasan",
    items: [{ label: "Dashboard", href: "/", icon: LayoutDashboard }],
  },
  {
    title: "Katalog",
    items: [
      { label: "Produk & Stok", href: "/produk", icon: Box },
      { label: "Kategori", href: "/kategori", icon: FolderTree },
    ],
  },
  {
    title: "Transaksi",
    items: [
      { label: "RFQ Sewa", href: "/rfq", icon: FileText },
      { label: "Pesanan B2C", href: "/pesanan", icon: Package },
      { label: "Pengantaran", href: "/pengantaran", icon: Truck },
    ],
  },
  {
    title: "Layanan & Operasional",
    items: [
      { label: "Tiket Servis", href: "/servis", icon: Wrench },
      { label: "Garansi", href: "/garansi", icon: Shield },
      { label: "Pesan Kontak", href: "/pesan", icon: MessageSquare },
      { label: "Privasi (UU PDP)", href: "/privasi", icon: Lock },
    ],
  },
  {
    title: "Konten & Analitik",
    items: [
      { label: "Ulasan Pelanggan", href: "/ulasan", icon: Star },
      { label: "Konten Situs", href: "/konten", icon: FileText },
      { label: "Blog CMS", href: "/blog", icon: BookOpen },
      { label: "Pengguna & Peran", href: "/pengguna", icon: Users },
      { label: "Laporan", href: "/laporan", icon: BarChart3 },
    ],
  },
  {
    title: "Sistem",
    items: [
      { label: "Email Outbox", href: "/email", icon: Mail },
      { label: "Berkas Yatim", href: "/sistem/berkas", icon: HardDrive },
      { label: "Kesiapan Launch", href: "/peluncuran", icon: Rocket },
      { label: "Log Audit", href: "/log-audit", icon: ShieldCheck },
      { label: "Pengaturan Situs", href: "/pengaturan", icon: Settings },
      { label: "Keamanan & MFA", href: "/keamanan", icon: Lock },
    ],
  },
];

export function AdminShell({
  adminName,
  aal,
  mfaRequired,
  pendingReviewsCount = 0,
  children,
}: {
  adminName: string;
  aal: "aal1" | "aal2";
  mfaRequired: boolean;
  pendingReviewsCount?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const adminMode = useAdminMode();
  const toAdmin = useAdminPath();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [idleWarning, setIdleWarning] = useState(false);

  // Peringatan & auto-logout setelah 30 menit tidak aktif di area admin
  useEffect(() => {
    let warnTimer: ReturnType<typeof setTimeout>;
    let logoutTimer: ReturnType<typeof setTimeout>;

    const resetTimers = () => {
      setIdleWarning(false);
      clearTimeout(warnTimer);
      clearTimeout(logoutTimer);
      warnTimer = setTimeout(() => setIdleWarning(true), INACTIVITY_WARN_MS);
      logoutTimer = setTimeout(async () => {
        try {
          const supabase = createClient();
          await supabase.auth.signOut();
        } finally {
          const loginHref = adminMode === "host" ? toAdmin("/login") : "/login";
          window.location.href = `${loginHref}?next=${encodeURIComponent(toAdmin("/"))}`;
        }
      }, INACTIVITY_LOGOUT_MS);
    };

    const events = ["mousedown", "keydown", "scroll", "touchstart"];
    for (const ev of events) {
      window.addEventListener(ev, resetTimers, { passive: true });
    }
    resetTimers();

    return () => {
      clearTimeout(warnTimer);
      clearTimeout(logoutTimer);
      for (const ev of events) {
        window.removeEventListener(ev, resetTimers);
      }
    };
  }, [adminMode, toAdmin]);

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/icon-32.png"
          alt=""
          width={28}
          height={28}
          className="h-7 w-7 shrink-0 object-contain"
        />
        <span className="text-base font-bold tracking-tight">Via Computama Admin</span>
      </div>

      <nav aria-label="Menu Admin" className="flex-1 overflow-y-auto p-3.5 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {group.title}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              if (item.soon) {
                return (
                  <span
                    key={item.label}
                    aria-disabled="true"
                    className="flex items-center justify-between rounded-xl px-3 py-2 text-xs text-muted-foreground/70 cursor-not-allowed"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      Segera
                    </Badge>
                  </span>
                );
              }
              const targetHref = toAdmin(item.href);
              const rootHref = toAdmin("/");
              const active =
                targetHref === rootHref
                  ? pathname === rootHref
                  : pathname === targetHref || pathname.startsWith(`${targetHref}/`);
              return (
                <Link
                  key={item.href}
                  href={targetHref}
                  onClick={() => setDrawerOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary/10 font-semibold text-primary"
                      : "text-foreground/80 hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span className="flex-1">{item.label}</span>
                  {item.href === "/ulasan" && pendingReviewsCount > 0 ? (
                    <Badge variant="warning" className="text-[10px]">
                      {pendingReviewsCount}
                    </Badge>
                  ) : null}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-border p-3.5">
        <a
          href={env.siteUrl}
          className="block rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          ← Kembali ke Situs Pelanggan
        </a>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface-muted text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-surface md:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-surface shadow-xl">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Tutup menu admin"
              className="absolute top-4 right-3 rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="md:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu admin"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </Button>
            <span className="text-sm font-semibold md:hidden">Via Computama Admin</span>
            <Badge variant={aal === "aal2" ? "success" : "secondary"}>
              {aal === "aal2"
                ? "MFA Aktif (AAL2)"
                : mfaRequired
                  ? "Wajib Verifikasi MFA"
                  : "Sesi Admin (AAL1)"}
            </Badge>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
              {adminName}
            </span>
            <AdminLogoutButton className="py-1.5 text-xs" />
          </div>
        </header>

        {idleWarning ? (
          <div
            role="alert"
            className="flex items-center gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Sesi admin Anda akan keluar otomatis dalam 2 menit karena tidak
              ada aktivitas. Gerakkan kursor atau klik untuk tetap masuk.
            </span>
          </div>
        ) : null}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
