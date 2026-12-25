import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Via Computama — Sewa & Jual Laptop Korporat",
    short_name: "Via Computama",
    description:
      "Solusi sewa laptop & PC korporat, penjualan perangkat IT, pengantaran seluruh Indonesia, dan layanan servis.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#0A3D91",
    icons: [
      {
        src: "/brand/icon-32.png",
        sizes: "32x32",
        type: "image/png",
      },
      {
        src: "/brand/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
      {
        src: "/brand/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
