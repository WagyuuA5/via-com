import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Via Computer Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function AdminAuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-subtle/50 px-4 py-12">
      <main className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-base font-bold tracking-tight text-foreground">
              Via Computer Admin
            </p>
            <p className="text-xs text-muted-foreground">
              Portal operasional internal (khusus staf terverifikasi)
            </p>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
