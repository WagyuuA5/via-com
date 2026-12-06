import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Fail-fast build/start produksi bila WARRANTY_HASH_SALT kosong atau terlalu pendek (< 32 karakter)
if (process.env.NODE_ENV === "production") {
  const salt = process.env.WARRANTY_HASH_SALT?.trim() ?? "";
  if (salt.length < 32) {
    throw new Error(
      "Build/start produksi dibatalkan: WARRANTY_HASH_SALT wajib diisi minimal 32 karakter (buat dengan: openssl rand -hex 32)."
    );
  }
}

const withNextIntl = createNextIntlPlugin("./src/lib/i18n/request.ts");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "xxygmrowmxiutzynbojl.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store, max-age=0" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
