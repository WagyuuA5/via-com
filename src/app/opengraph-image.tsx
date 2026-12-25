import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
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
          padding: "60px 68px",
          background: "linear-gradient(135deg, #061B45 0%, #0A3D91 100%)",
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
          <div style={{ display: "flex", alignItems: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoDataUri}
              alt="Via Computama"
              width={400}
              height={60}
            />
          </div>
          <div
            style={{
              fontSize: 18,
              fontWeight: 600,
              color: "#E0F2FE",
              padding: "8px 18px",
              borderRadius: "9999px",
              border: "1px solid rgba(224,242,254,0.35)",
              background: "rgba(6,27,69,0.4)",
            }}
          >
            Seluruh Indonesia · B2B & B2C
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
          <div style={{ fontSize: 24, color: "#DBEAFE", maxWidth: "860px" }}>
            Unit teruji QC, pengantaran seluruh Indonesia, servis teknisi, dan garansi resmi.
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
          <div>Via Computama</div>
          <div>Rental · Sales · Delivery · Service · Warranty</div>
        </div>
      </div>
    ),
    size
  );
}
