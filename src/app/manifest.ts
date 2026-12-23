import type { MetadataRoute } from "next";

// PLACEHOLDER: ganti ikon manifest dengan aset final merek Via Computer sebelum peluncuran
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Via Computer — Sewa & Jual Laptop Korporat",
    short_name: "Via Computer",
    description:
      "Solusi sewa laptop & PC korporat, penjualan perangkat IT, pengantaran Jabodetabek, dan layanan servis.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#2563EB",
    icons: [
      {
        src: "/icon",
        sizes: "32x32",
        type: "image/png",
      },
    ],
  };
}
