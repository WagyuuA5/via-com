import { adminPath } from "@/lib/surface";
import Link from "next/link";
import {
  AlertTriangle,
  Box,
  Clock,
  FileText,
  Lock,
  Mail,
  PackageCheck,
  Shield,
  Truck,
  Wrench,
} from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminDashboardData } from "@/features/admin/queries";
import { getAdmin9CDashboardCounts } from "@/features/admin/queries-9c";
import { getAdminPrelaunchStatus } from "@/features/admin/queries-10b";
import { formatOrderDateTime } from "@/features/orders/utils";

export default async function AdminDashboardPage() {
  await requireAdmin();
  const [{ stats, recentLogs }, counts9c, prelaunch] = await Promise.all([
    getAdminDashboardData(),
    getAdmin9CDashboardCounts(),
    getAdminPrelaunchStatus(),
  ]);
  const pendingLaunchChecks = prelaunch.checks.filter(
    (c) => c.status !== "ok"
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Operasional Via Computama"
        description="Ringkasan aktivitas bisnis, stok katalog, dan riwayat aksi admin."
        breadcrumbs={[{ label: "Dashboard" }]}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href={adminPath("/peluncuran")}>
              Kesiapan Launch
              <Badge
                variant={pendingLaunchChecks > 0 ? "warning" : "success"}
                className="ml-2"
              >
                {pendingLaunchChecks > 0
                  ? `${pendingLaunchChecks} belum hijau`
                  : "Siap"}
              </Badge>
            </Link>
          </Button>
        }
      />

      {/* Kartu Ringkasan */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Link
          href={adminPath("/rfq?tab=needs_quote")}
          className="rounded-2xl border border-border bg-card p-5 space-y-2 transition hover:border-primary/50 hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
            <Badge variant={stats.pendingRfqs > 0 ? "warning" : "secondary"}>
              Aktif
            </Badge>
          </div>
          <p className="text-2xl font-bold tabular-nums">{stats.pendingRfqs}</p>
          <p className="text-xs text-muted-foreground">RFQ Menunggu Penawaran</p>
        </Link>

        <Link
          href={adminPath("/pesanan?tab=verify")}
          className="rounded-2xl border border-border bg-card p-5 space-y-2 transition hover:border-primary/50 hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <PackageCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            <Badge
              variant={stats.pendingPaymentProofs > 0 ? "warning" : "secondary"}
            >
              Aktif
            </Badge>
          </div>
          <p className="text-2xl font-bold tabular-nums">
            {stats.pendingPaymentProofs}
          </p>
          <p className="text-xs text-muted-foreground">
            Pesanan Verifikasi Bayar
          </p>
        </Link>

        <Link
          href={adminPath("/pengantaran?tab=board")}
          className="rounded-2xl border border-border bg-card p-5 space-y-2 transition hover:border-primary/50 hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <Truck className="h-5 w-5 text-primary" aria-hidden="true" />
            <Badge variant="secondary">Hari Ini</Badge>
          </div>
          <p className="text-2xl font-bold tabular-nums">
            {stats.todayDeliveries}
          </p>
          <p className="text-xs text-muted-foreground">
            Jadwal Pengantaran Hari Ini
          </p>
        </Link>

        <Link
          href={adminPath("/servis?status=action_needed")}
          className="rounded-2xl border border-border bg-card p-5 space-y-2 transition hover:border-primary/50 hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <Wrench className="h-5 w-5 text-primary" aria-hidden="true" />
            <Badge variant={counts9c.openServiceTickets > 0 ? "warning" : "secondary"}>
              Aktif
            </Badge>
          </div>
          <p className="text-2xl font-bold tabular-nums">
            {counts9c.openServiceTickets}
          </p>
          <p className="text-xs text-muted-foreground">Tiket Servis Terbuka</p>
        </Link>

        <Link
          href={adminPath("/pesan?status=new")}
          className="rounded-2xl border border-border bg-card p-5 space-y-2 transition hover:border-primary/50 hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <Mail className="h-5 w-5 text-primary" aria-hidden="true" />
            <Badge variant={counts9c.newContactMessages > 0 ? "warning" : "secondary"}>
              Baru
            </Badge>
          </div>
          <p className="text-2xl font-bold tabular-nums">
            {counts9c.newContactMessages}
          </p>
          <p className="text-xs text-muted-foreground">Pesan Kontak Baru</p>
        </Link>

        <Link
          href={adminPath("/privasi?status=open")}
          className="rounded-2xl border border-border bg-card p-5 space-y-2 transition hover:border-primary/50 hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <Lock className="h-5 w-5 text-primary" aria-hidden="true" />
            <Badge variant={counts9c.openPrivacyRequests > 0 ? "warning" : "secondary"}>
              UU PDP
            </Badge>
          </div>
          <p className="text-2xl font-bold tabular-nums">
            {counts9c.openPrivacyRequests}
          </p>
          <p className="text-xs text-muted-foreground">Permintaan Privasi</p>
        </Link>

        <Link
          href={adminPath("/garansi?expiring=1")}
          className="rounded-2xl border border-border bg-card p-5 space-y-2 transition hover:border-primary/50 hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <Shield className="h-5 w-5 text-primary" aria-hidden="true" />
            <Badge variant={counts9c.expiringWarranties30d > 0 ? "warning" : "secondary"}>
              ≤ 30 Hari
            </Badge>
          </div>
          <p className="text-2xl font-bold tabular-nums">
            {counts9c.expiringWarranties30d}
          </p>
          <p className="text-xs text-muted-foreground">Garansi Hampir Habis</p>
        </Link>

        <Link
          href={adminPath("/produk?lowStock=1")}
          className="rounded-2xl border border-border bg-card p-5 space-y-2 transition hover:border-primary/50 hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <AlertTriangle
              className={`h-5 w-5 ${
                stats.lowStockProducts > 0
                  ? "text-amber-600"
                  : "text-emerald-600"
              }`}
              aria-hidden="true"
            />
            <Badge
              variant={stats.lowStockProducts > 0 ? "warning" : "success"}
            >
              ≤ {stats.lowStockThreshold} unit
            </Badge>
          </div>
          <p className="text-2xl font-bold tabular-nums">
            {stats.lowStockProducts}
          </p>
          <p className="text-xs text-muted-foreground">Produk Stok Rendah</p>
        </Link>
      </div>

      {/* Perlu Tindakan & Aktivitas Terbaru */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 border-border/80">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Perlu Tindakan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-3">
              <div>
                <p className="font-semibold text-foreground">
                  Produk Stok Rendah ({stats.lowStockProducts})
                </p>
                <p className="text-xs text-muted-foreground">
                  Stok jual atau sewa tersedia ≤ {stats.lowStockThreshold} unit
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href={adminPath("/produk?lowStock=1")}>
                  <Box className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Periksa</span>
                </Link>
              </Button>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-3">
              <div>
                <p className="font-semibold text-foreground">
                  Pengaturan & Keamanan MFA
                </p>
                <p className="text-xs text-muted-foreground">
                  Kelola profil perusahaan publik dan wajibkan MFA admin.
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href={adminPath("/pengaturan")}>Buka</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 border-border/80">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Aktivitas Admin Terbaru (Audit Log)</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Belum ada aksi admin tercatat.
              </p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {recentLogs.map((log) => (
                  <li key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-foreground">{log.summary}</p>
                      <p className="text-xs text-muted-foreground">
                        {log.actorName} · {log.action}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatOrderDateTime(log.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
