import { requireAdmin } from "@/features/admin/guard";
import { getAdminPrelaunchStatus } from "@/features/admin/queries-10b";
import { PrelaunchClient } from "@/features/admin/components/prelaunch-client";

export const dynamic = "force-dynamic";

export default async function AdminPrelaunchPage() {
  await requireAdmin();
  const status = await getAdminPrelaunchStatus();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Kesiapan Launch</h1>
        <p className="text-sm text-muted-foreground">
          Verifikasi seluruh persyaratan operasional, keamanan MFA, data demo,
          dan variabel lingkungan sebelum situs dibuka ke publik.
        </p>
      </div>

      <PrelaunchClient initial={status} />
    </div>
  );
}
