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

const isProd = process.env.NODE_ENV === "production";

const cspDirectives = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://xxygmrowmxiutzynbojl.supabase.co https://*.tile.openstreetmap.org https://unpkg.com",
  "font-src 'self' data:",
  "connect-src 'self' https://xxygmrowmxiutzynbojl.supabase.co wss://xxygmrowmxiutzynbojl.supabase.co https://challenges.cloudflare.com",
  "frame-src 'self' https://challenges.cloudflare.com https://maps.google.com https://www.google.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const allowedActionOrigins = Array.from(
  new Set(
    [
      "v-com.id",
      "www.v-com.id",
      "localhost:3000",
      "127.0.0.1:3000",
      "admin.localhost:3000",
      "localhost:3005",
      "127.0.0.1:3005",
      "admin.localhost:3005",
      ...(process.env.PUBLIC_HOST ? [process.env.PUBLIC_HOST.trim()] : []),
      ...(process.env.ADMIN_HOST ? [process.env.ADMIN_HOST.trim()] : []),
      ...(process.env.NEXT_PUBLIC_SITE_URL
        ? [new URL(process.env.NEXT_PUBLIC_SITE_URL).host]
        : []),
    ].filter(Boolean)
  )
);

const distDir = process.env.NEXT_DIST_DIR?.trim() || ".next";

const nextConfig: NextConfig = {
  distDir,
  reactStrictMode: true,
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "@radix-ui/react-accordion",
      "@radix-ui/react-dialog",
      "@radix-ui/react-label",
      "@radix-ui/react-select",
      "@radix-ui/react-separator",
      "@radix-ui/react-slot",
    ],
    serverActions: {
      allowedOrigins: allowedActionOrigins,
      bodySizeLimit: "4mb",
    },
  },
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
    const globalSecurityHeaders = [
      { key: "Content-Security-Policy", value: cspDirectives },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(), payment=()",
      },
      { key: "X-Frame-Options", value: "DENY" },
      ...(isProd
        ? [
            {
              key: "Strict-Transport-Security",
              value: "max-age=63072000; includeSubDomains; preload",
            },
          ]
        : []),
    ];

    return [
      {
        source: "/:path*",
        headers: globalSecurityHeaders,
      },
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
