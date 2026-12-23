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
  const title = post?.title ?? "Via Computer Journal — Panduan Perangkat IT Korporat";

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
          background: "linear-gradient(135deg, #0F172A 0%, #1E3A8A 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 28, fontWeight: 700, color: "#93C5FD" }}>
          Via Computer Journal
        </div>
        <div style={{ fontSize: 52, fontWeight: 800, lineHeight: 1.2 }}>
          {title}
        </div>
        <div style={{ fontSize: 24, color: "#CBD5E1" }}>v-com.id</div>
      </div>
    ),
    size
  );
}
