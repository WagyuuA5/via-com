import type { AppLocale } from "@/lib/constants";

/**
 * Batas aman unggahan lewat Next.js Server Action (Vercel Serverless Function
 * memiliki batas keras badan permintaan ~4,5 MB; kita tetapkan batas aman 4 MB
 * total per permintaan agar tidak pernah gagal HTTP 413 di produksi).
 */
export const MAX_SERVER_ACTION_TOTAL_BYTES = 4 * 1024 * 1024; // 4 MB
export const MAX_SINGLE_PDF_BYTES = 4 * 1024 * 1024; // 4 MB
export const MAX_EDITORIAL_IMAGE_DIMENSION = 2000; // produk, blog, site-assets
export const MAX_CUSTOMER_IMAGE_DIMENSION = 1600; // bukti bayar, foto servis, dokumen RFQ

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const ALLOWED_DOC_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export type UploadFileLike = {
  name: string;
  size: number;
  type: string;
};

export type UploadValidationResult =
  | { ok: true; totalBytes: number }
  | { ok: false; error: string };

export function formatBytesHuman(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateUploadBatch(
  files: readonly UploadFileLike[],
  options: {
    locale?: AppLocale;
    allowPdf?: boolean;
    maxTotalBytes?: number;
    maxFiles?: number;
  } = {}
): UploadValidationResult {
  const locale = options.locale ?? "id";
  const allowPdf = options.allowPdf ?? false;
  const maxTotalBytes = options.maxTotalBytes ?? MAX_SERVER_ACTION_TOTAL_BYTES;
  const maxFiles = options.maxFiles ?? 6;
  const allowedMimes = allowPdf
    ? ALLOWED_DOC_MIME_TYPES
    : ALLOWED_IMAGE_MIME_TYPES;

  if (files.length === 0) {
    return {
      ok: false,
      error:
        locale === "en"
          ? "Please select at least one file."
          : "Pilih minimal satu berkas terlebih dahulu.",
    };
  }

  if (files.length > maxFiles) {
    return {
      ok: false,
      error:
        locale === "en"
          ? `Maximum ${maxFiles} files per upload.`
          : `Maksimal ${maxFiles} berkas per unggahan.`,
    };
  }

  let totalBytes = 0;
  for (const file of files) {
    const mime = (file.type || "").toLowerCase();
    if (!allowedMimes.has(mime)) {
      return {
        ok: false,
        error:
          locale === "en"
            ? `Unsupported file type for "${file.name}". Allowed: ${allowPdf ? "JPG, PNG, WebP, or PDF" : "JPG, PNG, or WebP"}.`
            : `Format berkas "${file.name}" tidak didukung. Gunakan ${allowPdf ? "JPG, PNG, WebP, atau PDF" : "JPG, PNG, atau WebP"}.`,
      };
    }
    if (mime === "application/pdf" && file.size > MAX_SINGLE_PDF_BYTES) {
      return {
        ok: false,
        error:
          locale === "en"
            ? `PDF "${file.name}" (${formatBytesHuman(file.size)}) exceeds the 4 MB limit.`
            : `Berkas PDF "${file.name}" (${formatBytesHuman(file.size)}) melebihi batas 4 MB.`,
      };
    }
    totalBytes += file.size;
  }

  if (totalBytes > maxTotalBytes) {
    return {
      ok: false,
      error:
        locale === "en"
          ? `Total upload size (${formatBytesHuman(totalBytes)}) exceeds the ${formatBytesHuman(maxTotalBytes)} limit. Please upload fewer or smaller files.`
          : `Total ukuran unggahan (${formatBytesHuman(totalBytes)}) melebihi batas ${formatBytesHuman(maxTotalBytes)}. Kurangi jumlah berkas atau perkecil ukurannya.`,
    };
  }

  return { ok: true, totalBytes };
}
