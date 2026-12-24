import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminSurfaceProvider } from "@/components/admin/admin-surface-context";
import { requireAdmin } from "@/features/admin/guard";
import { getPendingReviewsCount } from "@/features/reviews/queries";
import { BRAND } from "@/lib/constants";
import {
  ADMIN_CLIENT_NAMESPACES,
  loadNamespaceMessages,
} from "@/lib/i18n/messages";
import { getAdminMode } from "@/lib/surface";

export const metadata: Metadata = {
  title: {
    default: BRAND.adminName,
    template: `%s | ${BRAND.adminName}`,
  },
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Layout mengizinkan AAL1 agar /admin/keamanan tetap bisa diakses untuk verifikasi/daftar MFA.
  // Setiap halaman & Server Action lain memanggil requireAdmin() penuh (menolak AAL1 bila admin_mfa_required = true).
  const ctx = await requireAdmin({ allowAal1ForMfaPage: true });
  const pendingReviewsCount = await getPendingReviewsCount();
  const adminMode = getAdminMode();
  const adminMessages = await loadNamespaceMessages(
    "id",
    ADMIN_CLIENT_NAMESPACES
  );

  return (
    <NextIntlClientProvider locale="id" messages={adminMessages}>
      <AdminSurfaceProvider mode={adminMode}>
        <AdminShell
          adminName={ctx.fullName}
          aal={ctx.aal}
          mfaRequired={ctx.mfaRequired}
          pendingReviewsCount={pendingReviewsCount}
        >
          {children}
        </AdminShell>
      </AdminSurfaceProvider>
    </NextIntlClientProvider>
  );
}
