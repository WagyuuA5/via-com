import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import {
  MAX_SERVER_ACTION_TOTAL_BYTES,
  validateUploadBatch,
} from "../limits";

vi.mock("server-only", () => ({}));

import {
  processPublicImageUpload,
  sanitizeCustomerUpload,
} from "../server-image";

describe("Production-ready upload limits & server image processor (Phase 13 Part 2)", () => {
  it("enforces <= 4 MB total payload limit with friendly ID and EN messages", () => {
    expect(
      validateUploadBatch(
        [{ name: "photo.jpg", size: 1_500_000, type: "image/jpeg" }],
        { locale: "id" }
      ).ok
    ).toBe(true);

    const tooBigId = validateUploadBatch(
      [
        { name: "a.jpg", size: 2_500_000, type: "image/jpeg" },
        { name: "b.jpg", size: 2_500_000, type: "image/jpeg" },
      ],
      { locale: "id" }
    );
    expect(tooBigId.ok).toBe(false);
    if (!tooBigId.ok) expect(tooBigId.error).toContain("melebihi batas");

    const tooBigEn = validateUploadBatch(
      [{ name: "big.pdf", size: MAX_SERVER_ACTION_TOTAL_BYTES + 1, type: "application/pdf" }],
      { locale: "en", allowPdf: true }
    );
    expect(tooBigEn.ok).toBe(false);
    if (!tooBigEn.ok) expect(tooBigEn.error).toContain("exceeds");
  });

  it("strips EXIF/GPS metadata, converts to WebP <= 2000px, and generates tiny blurDataURL", async () => {
    // Buat JPEG nyata dengan metadata EXIF GPS
    const jpegWithExif = await sharp({
      create: {
        width: 2400,
        height: 1800,
        channels: 3,
        background: { r: 37, g: 99, b: 235 },
      },
    })
      .jpeg({ quality: 85 })
      .withExif({
        IFD0: { Make: "VcomTestCamera" },
        IFD3: { GPSLatitudeRef: "S", GPSLongitudeRef: "E" },
      })
      .toBuffer();

    const metaBefore = await sharp(jpegWithExif).metadata();
    expect(metaBefore.exif).toBeDefined();

    const processed = await processPublicImageUpload(jpegWithExif);
    expect(processed.contentType).toBe("image/webp");
    expect(processed.width).toBeLessThanOrEqual(2000);
    expect(processed.height).toBeLessThanOrEqual(2000);
    expect(processed.blurDataURL.startsWith("data:image/webp;base64,")).toBe(
      true
    );
    expect(processed.blurDataURL.length).toBeLessThan(600);

    // Pastikan EXIF/GPS benar-benar hilang
    const metaAfter = await sharp(processed.buffer).metadata();
    expect(metaAfter.exif).toBeUndefined();
  });

  it("rejects spoofed files and preserves valid PDFs untouched in sanitizeCustomerUpload", async () => {
    const spoofed = Buffer.from("<svg><script>alert(1)</script></svg>");
    await expect(processPublicImageUpload(spoofed)).rejects.toThrow(/tidak valid|menyamar/i);
    await expect(sanitizeCustomerUpload(spoofed)).rejects.toThrow(/tidak valid|menyamar/i);

    const fakePdf = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF");
    const pdfRes = await sanitizeCustomerUpload(fakePdf, { allowPdf: true });
    expect(pdfRes.contentType).toBe("application/pdf");
    expect(pdfRes.buffer.equals(fakePdf)).toBe(true);
  });
});
