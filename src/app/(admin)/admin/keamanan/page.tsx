import { PageHeader } from "@/components/admin/page-header";
import { MfaSecurityManager } from "@/features/admin/components/mfa-manager";
import { requireAdmin } from "@/features/admin/guard";
import { countUnusedMfaBackupCodes } from "@/features/admin/queries-9c";
import { sanitizeRedirectPath } from "@/lib/security/safe-redirect";
import { adminPath } from "@/lib/surface";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminKeamananPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const ctx = await requireAdmin({ allowAal1ForMfaPage: true });
  const sp = await searchParams;
  const rawNext = typeof sp.next === "string" ? sp.next : undefined;
  const nextAfterVerify = sanitizeRedirectPath(rawNext, adminPath("/"));
  const remainingBackupCodes = await countUnusedMfaBackupCodes(ctx.userId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Keamanan & MFA Admin"
        description="Pindai QR aplikasi authenticator, masukkan satu kode 6 digit, dan simpan kode cadangan Anda."
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Keamanan & MFA" },
        ]}
      />

      <MfaSecurityManager
        initialAal={ctx.aal}
        mfaRequired={ctx.mfaRequired}
        nextAfterVerify={nextAfterVerify}
        initialRemainingBackupCodes={remainingBackupCodes}
      />
    </div>
  );
}
