"use client";

import { useLocale } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/lib/i18n/navigation";

export default function LocaleError({ reset }: { error: Error; reset: () => void }) {
  const isEn = useLocale() === "en";

  return (
    <main className="vcom-container flex min-h-[70vh] flex-col items-center justify-center py-16 text-center space-y-4">
      <p className="text-sm font-bold text-destructive">500</p>
      <h1 className="vcom-h1 font-bold text-foreground">
        {isEn ? "Something Went Wrong" : "Terjadi Kendala Sementara"}
      </h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {isEn
          ? "We could not load this page right now. Please try again or return to the homepage."
          : "Halaman ini belum dapat dimuat saat ini. Silakan coba lagi atau kembali ke beranda."}
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Button type="button" variant="primary" size="md" onClick={reset}>
          {isEn ? "Try Again" : "Coba Lagi"}
        </Button>
        <Button variant="outline" size="md" asChild>
          <Link href="/">{isEn ? "Back to Home" : "Kembali ke Beranda"}</Link>
        </Button>
      </div>
    </main>
  );
}
