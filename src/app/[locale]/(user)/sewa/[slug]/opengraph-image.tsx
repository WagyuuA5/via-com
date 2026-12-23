import { ImageResponse } from "next/og";
import { getProductDetailBySlug } from "@/features/catalog/queries";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function RentProductOgImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductDetailBySlug("rent", slug);
  const title = product?.name ?? "Sewa Laptop & Workstation Korporat";
  const brand = product?.brand ?? "Via Computer";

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
          background: "linear-gradient(135deg, #0F172A 0%, #1D4ED8 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 26, fontWeight: 700, color: "#93C5FD" }}>
          Via Computer · Sewa Korporat · {brand}
        </div>
        <div style={{ fontSize: 52, fontWeight: 800, lineHeight: 1.2 }}>
          {title}
        </div>
        <div style={{ fontSize: 24, color: "#CBD5E1" }}>v-com.id/sewa</div>
      </div>
    ),
    size
  );
}
