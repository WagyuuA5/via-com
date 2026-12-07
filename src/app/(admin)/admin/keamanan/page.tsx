import { adminPath } from "@/lib/surface";
import { PageHeader } from "@/components/admin/page-header";
import { MfaSecurityManager } from "@/features/admin/components/mfa-manager";
import { requireAdmin } from "@/features/admin/guard";

export default async function AdminKeamananPage() {
  const ctx = await requireAdmin({ allowAal1ForMfaPage: true });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Keamanan & MFA Admin"
        description="Kelola autentikasi dua faktor (TOTP) untuk melindungi akses panel admin."
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Keamanan & MFA" },
        ]}
      />

      <MfaSecurityManager
        initialAal={ctx.aal}
        mfaRequired={ctx.mfaRequired}
      />
    </div>
  );
}
