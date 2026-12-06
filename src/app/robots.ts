import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const disallow = [
    "/admin",
    "/admin/",
    "/akun",
    "/akun/",
    "/en/akun",
    "/en/akun/",
    "/checkout",
    "/checkout/",
    "/en/checkout",
    "/en/checkout/",
    "/keranjang",
    "/en/keranjang",
    "/api/",
    "/dev/",
    "/en/dev/",
    "/login",
    "/en/login",
    "/register",
    "/en/register",
    "/reset-password",
    "/en/reset-password",
    "/lupa-password",
    "/en/lupa-password",
  ];

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow,
      },
    ],
    sitemap: `${env.siteUrl}/sitemap.xml`,
  };
}
