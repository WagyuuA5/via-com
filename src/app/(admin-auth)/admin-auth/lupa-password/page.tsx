import type { Metadata } from "next";
import { AdminForgotPasswordForm } from "@/features/admin/components/admin-auth-forms";

export const metadata: Metadata = {
  title: "Lupa Kata Sandi | Via Computama Admin",
  robots: { index: false, follow: false },
};

export default function AdminForgotPasswordPage() {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-bold text-foreground">
          Pemulihan Kata Sandi Admin
        </h1>
        <p className="text-sm text-muted-foreground">
          Masukkan email akun admin Anda untuk menerima tautan pengaturan ulang
          kata sandi.
        </p>
      </div>
      <AdminForgotPasswordForm />
    </div>
  );
}
