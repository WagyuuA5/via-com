import { adminPath } from "@/lib/surface";
import Link from "next/link";
import { requireAdmin } from "@/features/admin/guard";
import { listAdminEmailOutbox } from "@/features/admin/queries-10b";
import { EmailOutboxClient } from "@/features/admin/components/email-outbox-client";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminEmailPage() {
  await requireAdmin();
  const rows = await listAdminEmailOutbox();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Antrean Email Transaksional
          </h1>
          <p className="text-sm text-muted-foreground">
            Pantau pengiriman email outbox, periksa payload minimal, dan kirim
            ulang email yang gagal.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href={adminPath("/pengaturan")}>Pengaturan Notifikasi</Link>
        </Button>
      </div>

      <EmailOutboxClient initialRows={rows} />
    </div>
  );
}
