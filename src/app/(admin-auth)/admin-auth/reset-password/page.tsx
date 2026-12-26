import type { Metadata } from "next";
import { AdminResetPasswordForm } from "@/features/admin/components/admin-auth-forms";

export const metadata: Metadata = {
  title: "Atur Ulang Kata Sandi | Via Computama Admin",
  robots: { index: false, follow: false },
};

export default function AdminResetPasswordPage() {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-bold text-foreground">
          Atur Ulang Kata Sandi Admin
        </h1>
        <p className="text-sm text-muted-foreground">
          Masukkan kata sandi baru yang kuat untuk akun admin Anda.
        </p>
      </div>
      <AdminResetPasswordForm />
    </div>
  );
}
