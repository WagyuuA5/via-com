import { adminPath } from "@/lib/surface";
import Link from "next/link";
import { requireAdmin } from "@/features/admin/guard";
import {
  getAdminEmailSummary,
  listAdminEmailOutbox,
} from "@/features/admin/queries-10b";
import { EmailOutboxClient } from "@/features/admin/components/email-outbox-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminEmailPage() {
  await requireAdmin();
  const [rows, summary] = await Promise.all([
    listAdminEmailOutbox(),
    getAdminEmailSummary(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Antrean Email Transaksional
          </h1>
          <p className="text-sm text-muted-foreground">
            Pantau penyedia aktif, kuota harian Asia/Jakarta, antrean per
            prioritas, dan kirim ulang email yang gagal.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href={adminPath("/pengaturan")}>Pengaturan Notifikasi</Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase text-muted-foreground">
              Penyedia Aktif
            </p>
            <p className="mt-1 text-lg font-bold text-foreground">
              {summary.provider}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase text-muted-foreground">
              Terkirim Hari Ini (WIB)
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
              {summary.sentToday} / {summary.dailyCap}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase text-muted-foreground">
              Antrean per Prioritas
            </p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
              P1 Kritis: {summary.queuedByPriority.p1} · P2 Normal:{" "}
              {summary.queuedByPriority.p2} · P3 Rendah:{" "}
              {summary.queuedByPriority.p3}
            </p>
          </CardContent>
        </Card>
      </div>

      <EmailOutboxClient initialRows={rows} />
    </div>
  );
}
