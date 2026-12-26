import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getPublishedPostBySlug } from "@/features/blog/queries";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function BlogOpenGraphImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const post = await getPublishedPostBySlug(
    locale === "en" ? "en" : "id",
    slug
  );
  const title = post?.title ?? "Via Computama — Berita & Panduan Perangkat IT Korporat";
  const logoBuf = fs.readFileSync(
    path.join(process.cwd(), "public", "brand", "logo-wordmark-white.png")
  );
  const logoDataUri = `data:image/png;base64,${logoBuf.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "linear-gradient(135deg, #061B45 0%, #0A3D91 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoDataUri} alt="Via Computama" width={340} height={51} />
          <div style={{ fontSize: 24, fontWeight: 700, color: "#BAE6FD" }}>
            Berita & Panduan
          </div>
        </div>
        <div style={{ fontSize: 52, fontWeight: 800, lineHeight: 1.2 }}>
          {title}
        </div>
        <div style={{ fontSize: 24, color: "#CBD5E1" }}>Via Computama</div>
      </div>
    ),
    size
  );
}
