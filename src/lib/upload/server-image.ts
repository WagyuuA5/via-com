import "server-only";
import sharp from "sharp";
import { verifyFileMagicBytes } from "@/lib/security/magic-bytes";
import {
  MAX_CUSTOMER_IMAGE_DIMENSION,
  MAX_EDITORIAL_IMAGE_DIMENSION,
  MAX_SINGLE_PDF_BYTES,
} from "./limits";

export type ProcessedPublicImage = {
  buffer: Buffer;
  contentType: "image/webp";
  extension: "webp";
  width: number;
  height: number;
  blurDataURL: string;
};

export type SanitizedCustomerFile = {
  buffer: Buffer;
  contentType: "image/webp" | "application/pdf";
  extension: "webp" | "pdf";
};

function detectAllowedMime(
  input: Buffer,
  candidates: readonly ("image/jpeg" | "image/png" | "image/webp" | "application/pdf")[]
): "image/jpeg" | "image/png" | "image/webp" | "application/pdf" | null {
  for (const mime of candidates) {
    if (verifyFileMagicBytes(input, mime)) return mime;
  }
  return null;
}

/**
 * Memproses gambar publik (produk, blog, site-assets):
 * 1. Validasi magic bytes (tolak berkas menyamar, SVG, atau PDF).
 * 2. Auto-orientasi + resize sisi terpanjang <= 2000 px (tanpa pembesaran).
 * 3. Konversi ke WebP kualitas 82 — otomatis MENGHAPUS seluruh metadata EXIF/GPS.
 * 4. Menghasilkan blurDataURL kecil (16 px WebP base64).
 */
export async function processPublicImageUpload(
  input: Buffer,
  options: { maxDimension?: number } = {}
): Promise<ProcessedPublicImage> {
  const detected = detectAllowedMime(input, [
    "image/jpeg",
    "image/png",
    "image/webp",
  ]);
  if (!detected) {
    throw new Error(
      "Berkas gambar tidak valid atau format menyamar (hanya JPG, PNG, WebP asli)."
    );
  }

  const maxDim = options.maxDimension ?? MAX_EDITORIAL_IMAGE_DIMENSION;

  const pipeline = sharp(input, { failOn: "error" })
    .rotate()
    .resize({
      width: maxDim,
      height: maxDim,
      fit: "inside",
      withoutEnlargement: true,
    });

  const { data: webpBuf, info } = await pipeline
    .clone()
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  const blurBuf = await pipeline
    .clone()
    .resize({ width: 16, height: 16, fit: "inside" })
    .webp({ quality: 35 })
    .toBuffer();

  return {
    buffer: webpBuf,
    contentType: "image/webp",
    extension: "webp",
    width: info.width,
    height: info.height,
    blurDataURL: `data:image/webp;base64,${blurBuf.toString("base64")}`,
  };
}

/**
 * Sanitasi unggahan pelanggan (bukti bayar, foto servis, dokumen RFQ):
 * - PDF asli (%PDF) dibiarkan utuh (wajib <= 4 MB).
 * - Gambar (JPG/PNG/WebP) diubah ke WebP <= 1600 px dengan metadata EXIF/GPS DIHAPUS.
 */
export async function sanitizeCustomerUpload(
  input: Buffer,
  options: { allowPdf?: boolean; maxDimension?: number } = {}
): Promise<SanitizedCustomerFile> {
  const allowPdf = options.allowPdf ?? true;
  const candidates: readonly (
    | "image/jpeg"
    | "image/png"
    | "image/webp"
    | "application/pdf"
  )[] = allowPdf
    ? ["image/jpeg", "image/png", "image/webp", "application/pdf"]
    : ["image/jpeg", "image/png", "image/webp"];

  const detected = detectAllowedMime(input, candidates);
  if (!detected) {
    throw new Error(
      allowPdf
        ? "Format berkas tidak valid atau menyamar (hanya JPG, PNG, WebP, atau PDF asli)."
        : "Format foto tidak valid atau menyamar (hanya JPG, PNG, atau WebP asli)."
    );
  }

  if (detected === "application/pdf") {
    if (input.byteLength > MAX_SINGLE_PDF_BYTES) {
      throw new Error("Berkas PDF melebihi batas maksimal 4 MB.");
    }
    return {
      buffer: input,
      contentType: "application/pdf",
      extension: "pdf",
    };
  }

  const maxDim = options.maxDimension ?? MAX_CUSTOMER_IMAGE_DIMENSION;
  const cleaned = await sharp(input, { failOn: "error" })
    .rotate()
    .resize({
      width: maxDim,
      height: maxDim,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 80 })
    .toBuffer();

  return {
    buffer: cleaned,
    contentType: "image/webp",
    extension: "webp",
  };
}
