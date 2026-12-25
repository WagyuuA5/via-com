import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  Clock,
  FileText,
  Lock,
  MapPin,
  Package,
  ShieldCheck,
  Star,
  UserCog,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAccountDashboardData } from "@/features/account/queries";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { formatOrderDate } from "@/features/orders/utils";
import { Link } from "@/lib/i18n/navigation";

export const metadata: Metadata = {
  title: "Akun Saya",
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const [t, tRfq, tOrders, { user, profile }, dashboard] = await Promise.all([
    getTranslations("auth"),
    getTranslations("rfq.account"),
    getTranslations("orders"),
    getCurrentUserProfile(),
    getAccountDashboardData(),
  ]);

  if (!user) {
    redirect("/login?next=/akun");
  }

  const displayName = profile?.full_name || user.email || "Pengguna Via Computama";

  return (
    <div className="vcom-container py-8 sm:py-10 space-y-8">
      {/* Header Sapaan */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-border bg-card p-6 shadow-xs">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            {t("accountTitle")}
          </p>
          <h1 className="vcom-h2 font-bold text-foreground">
            Halo, {displayName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {user.email}
            {profile?.company_name ? ` · ${profile.company_name}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LogoutButton />
        </div>
      </div>

      {/* 4 Kartu Ringkasan */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Link
          href="/akun/penawaran"
          className="rounded-2xl border border-border bg-card p-5 transition hover:border-primary/40 hover:shadow-xs"
        >
          <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
          <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">
            {dashboard.counts.activeRfqs}
          </p>
          <p className="text-xs text-muted-foreground">Penawaran Aktif</p>
        </Link>

        <Link
          href="/akun/pesanan"
          className="rounded-2xl border border-border bg-card p-5 transition hover:border-primary/40 hover:shadow-xs"
        >
          <Package className="h-5 w-5 text-primary" aria-hidden="true" />
          <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">
            {dashboard.counts.activeOrders}
          </p>
          <p className="text-xs text-muted-foreground">Pesanan Berjalan</p>
        </Link>

        <Link
          href="/akun/servis"
          className="rounded-2xl border border-border bg-card p-5 transition hover:border-primary/40 hover:shadow-xs"
        >
          <Wrench className="h-5 w-5 text-primary" aria-hidden="true" />
          <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">
            {dashboard.counts.openTickets}
          </p>
          <p className="text-xs text-muted-foreground">Tiket Servis Terbuka</p>
        </Link>

        <Link
          href="/akun/garansi"
          className="rounded-2xl border border-border bg-card p-5 transition hover:border-primary/40 hover:shadow-xs"
        >
          <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
          <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">
            {dashboard.counts.activeWarranties}
          </p>
          <p className="text-xs text-muted-foreground">Garansi Aktif</p>
        </Link>
      </div>

      {/* Tautan Cepat */}
      <div className="flex flex-wrap gap-2.5">
        <Button variant="primary" size="sm" asChild>
          <Link href="/akun/penawaran">
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>{tRfq("menuLink")}</span>
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/akun/pesanan">
            <Package className="h-4 w-4" aria-hidden="true" />
            <span>{tOrders("menuOrdersLink")}</span>
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/akun/alamat">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            <span>{tOrders("menuAddressesLink")}</span>
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/akun/servis">
            <Wrench className="h-4 w-4" aria-hidden="true" />
            <span>Servis Saya</span>
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/akun/garansi">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Garansi Saya</span>
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/akun/profil">
            <UserCog className="h-4 w-4" aria-hidden="true" />
            <span>Profil & Keamanan</span>
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/akun/privasi">
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>Privasi & Data</span>
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/ulasan#tulis-ulasan">
            <Star className="h-4 w-4 text-[#FFB000]" aria-hidden="true" />
            <span>Tulis Ulasan</span>
          </Link>
        </Button>
      </div>

      {/* Aktivitas Terbaru */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Clock className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>Aktivitas Terbaru</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {dashboard.recentActivity.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada aktivitas terbaru. Mulai dengan mengajukan penawaran
              sewa, berbelanja unit, atau membuat tiket servis.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {dashboard.recentActivity.map((item) => (
                <li key={item.id} className="py-3">
                  <Link
                    href={item.href}
                    className="flex flex-wrap items-center justify-between gap-2 hover:text-primary"
                  >
                    <div>
                      <p className="font-mono text-sm font-semibold text-foreground">
                        {item.reference}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.subtitle} · {formatOrderDate(item.createdAt)}
                      </p>
                    </div>
                    <Badge variant="outline">{item.status}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
