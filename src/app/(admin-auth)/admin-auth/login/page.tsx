import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminLoginForm } from "@/features/admin/components/admin-auth-forms";

export const metadata: Metadata = {
  title: "Masuk | Via Computama Admin",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-bold text-foreground">Masuk Admin</h1>
        <p className="text-sm text-muted-foreground">
          Gunakan akun staf berizin admin. Verifikasi MFA diperlukan untuk aksi
          sensitif.
        </p>
      </div>
      <Suspense fallback={null}>
        <AdminLoginForm />
      </Suspense>
    </div>
  );
}
