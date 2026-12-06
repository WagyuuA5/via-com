import { ImageResponse } from "next/og";

// PLACEHOLDER: ganti dengan gambar Open Graph final merek V-com sebelum peluncuran
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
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
          background: "linear-gradient(135deg, #0F172A 0%, #2563EB 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 32, fontWeight: 800 }}>V-com</div>
        <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1.15 }}>
          Sewa & Jual Laptop Korporat Jabodetabek
        </div>
        <div style={{ fontSize: 24, color: "#DBEAFE" }}>
          v-com.id · B2B Rental · B2C Sales · Service & Warranty
        </div>
      </div>
    ),
    size
  );
}
