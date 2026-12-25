import type { Metadata } from "next";
import Image from "next/image";

export const metadata: Metadata = {
  title: "Via Computama Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function AdminAuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-subtle/50 px-4 py-12">
      <main className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8">
        <div className="mb-6 space-y-2">
          <Image
            src="/brand/logo-wordmark.png"
            alt="Via Computama"
            width={1200}
            height={179}
            priority
            className="h-7 w-auto object-contain"
          />
          <div>
            <p className="text-sm font-bold tracking-tight text-foreground">
              Via Computama Admin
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
