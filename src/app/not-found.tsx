import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function RootNotFound() {
  return (
    <main className="vcom-container flex min-h-[70vh] flex-col items-center justify-center py-16 text-center space-y-4">
      <p className="text-sm font-bold text-primary">404</p>
      <h1 className="vcom-h1 font-bold text-foreground">
        Halaman Tidak Ditemukan
      </h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Halaman yang Anda cari mungkin telah dipindahkan atau tidak tersedia.
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Button variant="primary" size="md" asChild>
          <Link href="/">Kembali ke Beranda</Link>
        </Button>
        <Button variant="outline" size="md" asChild>
          <Link href="/kontak">Hubungi Kami</Link>
        </Button>
      </div>
    </main>
  );
}
