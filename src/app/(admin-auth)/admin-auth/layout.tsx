import type { Metadata } from "next";
import Image from "next/image";

export const metadata: Metadata = {
  title: "Admin Via Computama",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function AdminAuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center bg-[#061B45] px-4 py-10 sm:py-14"
      style={{
        backgroundImage:
          "linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)",
        backgroundSize: "48px 48px",
      }}
    >
      <div className="mb-6 flex flex-col items-center text-center">
        <Image
          src="/brand/logo-wordmark-white.png"
          alt="Via Computama"
          width={1200}
          height={179}
          priority
          className="h-8 w-auto object-contain sm:h-9"
        />
        <span className="mt-3 inline-flex items-center rounded-full border border-amber-300/35 bg-amber-400/15 px-3 py-0.5 text-xs font-semibold tracking-wide text-amber-200">
          Khusus pengelola
        </span>
        <p className="mt-2 text-lg font-bold tracking-tight text-white">
          Admin Via Computama
        </p>
      </div>

      <main className="w-full max-w-md rounded-2xl border border-white/10 bg-white p-6 text-[#0B1220] shadow-xl sm:p-8">
        {children}
      </main>
    </div>
  );
}
