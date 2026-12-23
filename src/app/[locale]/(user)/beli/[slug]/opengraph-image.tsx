import { ImageResponse } from "next/og";
import { getProductDetailBySlug } from "@/features/catalog/queries";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function SaleProductOgImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductDetailBySlug("buy", slug);
  const title = product?.name ?? "Jual Laptop & PC Bisnis";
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
          background: "linear-gradient(135deg, #0F172A 0%, #047857 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 26, fontWeight: 700, color: "#A7F3D0" }}>
          Via Computer · Beli Perangkat · {brand}
        </div>
        <div style={{ fontSize: 52, fontWeight: 800, lineHeight: 1.2 }}>
          {title}
        </div>
        <div style={{ fontSize: 24, color: "#CBD5E1" }}>v-com.id/beli</div>
      </div>
    ),
    size
  );
}
