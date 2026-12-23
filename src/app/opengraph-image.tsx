import { ImageResponse } from "next/og";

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
          padding: "60px 68px",
          background:
            "linear-gradient(135deg, #0F172A 0%, #1E3A8A 52%, #0284C7 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "14px",
                background: "#2563EB",
                border: "2px solid rgba(255,255,255,0.28)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 22,
                fontWeight: 800,
                letterSpacing: "-0.04em",
              }}
            >
              VC
            </div>
            <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: "-0.02em" }}>
              Via Computer
            </div>
          </div>
          <div
            style={{
              fontSize: 18,
              fontWeight: 600,
              color: "#E0F2FE",
              padding: "8px 18px",
              borderRadius: "9999px",
              border: "1px solid rgba(224,242,254,0.35)",
              background: "rgba(15,23,42,0.3)",
            }}
          >
            Jabodetabek · B2B & B2C
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: 58,
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
              maxWidth: "960px",
            }}
          >
            Sewa & Jual Laptop Korporat Siap Kerja
          </div>
          <div style={{ fontSize: 24, color: "#DBEAFE", maxWidth: "820px" }}>
            Unit tersertifikasi QC, pengantaran Jabodetabek, servis teknisi, dan garansi resmi.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.18)",
            paddingTop: "22px",
            fontSize: 20,
            color: "#BAE6FD",
          }}
        >
          <div>v-com.id</div>
          <div>Rental · Sales · Delivery · Service · Warranty</div>
        </div>
      </div>
    ),
    size
  );
}
