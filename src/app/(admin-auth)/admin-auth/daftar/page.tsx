import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminInviteRegisterForm } from "@/features/admin/components/admin-auth-forms";
import { peekAdminInvitationServer } from "@/features/auth/admin-actions";

export const metadata: Metadata = {
  title: "Daftar Pengelola | Admin Via Computama",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminDaftarPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const rawToken = typeof sp.token === "string" ? sp.token.trim() : "";

  const invitation = await peekAdminInvitationServer(rawToken);
  if (!invitation.valid) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-bold text-[#0B1220]">
          Daftar Akun Pengelola
        </h1>
        <p className="text-sm text-[#475569]">
          Lengkapi nama dan kata sandi pengelola (minimal 12 karakter). Setelah
          verifikasi email, Anda wajib mengaktifkan MFA.
        </p>
      </div>

      <AdminInviteRegisterForm
        token={rawToken.toLowerCase()}
        lockedEmail={invitation.email}
      />
    </div>
  );
}
