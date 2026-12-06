import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdmin } from "@/features/admin/guard";
import { BRAND } from "@/lib/constants";
import idMessages from "@/messages/id.json";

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

  return (
    <NextIntlClientProvider locale="id" messages={idMessages}>
      <AdminShell
        adminName={ctx.fullName}
        aal={ctx.aal}
        mfaRequired={ctx.mfaRequired}
      >
        {children}
      </AdminShell>
    </NextIntlClientProvider>
  );
}
