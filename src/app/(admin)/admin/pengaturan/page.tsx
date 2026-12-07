import { adminPath } from "@/lib/surface";
import { PageHeader } from "@/components/admin/page-header";
import { SettingsManager } from "@/features/admin/components/settings-manager";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminSettingsData } from "@/features/admin/queries";

export default async function AdminPengaturanPage() {
  const ctx = await requireAdmin();
  const { settings, auditHistory } = await getAdminSettingsData();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengaturan Situs"
        description="Kelola profil perusahaan publik, metrik kepercayaan, ambang stok rendah, dan kebijakan MFA."
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Pengaturan Situs" },
        ]}
      />

      <SettingsManager
        settings={settings}
        auditHistory={auditHistory}
        currentAal={ctx.aal}
      />
    </div>
  );
}
