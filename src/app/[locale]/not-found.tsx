import { getLocale } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Link } from "@/lib/i18n/navigation";

export default async function LocaleNotFound() {
  const isEn = (await getLocale()) === "en";

  return (
    <main className="vcom-container flex min-h-[70vh] flex-col items-center justify-center py-16 text-center space-y-4">
      <p className="text-sm font-bold text-primary">404</p>
      <h1 className="vcom-h1 font-bold text-foreground">
        {isEn ? "Page Not Found" : "Halaman Tidak Ditemukan"}
      </h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {isEn
          ? "The page you are looking for may have been moved or is unavailable."
          : "Halaman yang Anda cari mungkin telah dipindahkan atau tidak tersedia."}
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Button variant="primary" size="md" asChild>
          <Link href="/">{isEn ? "Back to Home" : "Kembali ke Beranda"}</Link>
        </Button>
        <Button variant="outline" size="md" asChild>
          <Link href="/kontak">{isEn ? "Contact Us" : "Hubungi Kami"}</Link>
        </Button>
      </div>
    </main>
  );
}
