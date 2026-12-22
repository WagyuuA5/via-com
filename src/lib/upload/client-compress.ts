"use client";

import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_CUSTOMER_IMAGE_DIMENSION,
  MAX_SINGLE_PDF_BYTES,
} from "./limits";

export type CompressOptions = {
  maxDimension?: number;
  quality?: number;
  onProgress?: (completed: number, total: number) => void;
};

/**
 * Kompresi gambar murni di klien memakai Canvas API (tanpa pustaka eksternal).
 * - Muat modul ini secara malas (`await import("@/lib/upload/client-compress")`)
 *   hanya saat pengguna memilih berkas.
 * - PDF tidak dikompres (tetap dicek batas 4 MB).
 * - Mengubah gambar ke WebP (cadangan JPEG) kualitas ~0,8, sisi terpanjang <= maxDimension.
 */
export async function compressImageFile(
  file: File,
  options: { maxDimension?: number; quality?: number } = {}
): Promise<File> {
  const mime = (file.type || "").toLowerCase();
  if (mime === "application/pdf") {
    if (file.size > MAX_SINGLE_PDF_BYTES) {
      throw new Error(
        `Berkas PDF "${file.name}" melebihi batas maksimal 4 MB.`
      );
    }
    return file;
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
    return file;
  }

  const maxDim = options.maxDimension ?? MAX_CUSTOMER_IMAGE_DIMENSION;
  const quality = options.quality ?? 0.8;

  if (typeof window === "undefined" || typeof document === "undefined") {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = bitmap;
    const longest = Math.max(width, height);
    const scale = longest > maxDim ? maxDim / longest : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.drawImage(bitmap, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(
        (b) => {
          if (b && b.type === "image/webp") {
            resolve(b);
          } else {
            canvas.toBlob((jb) => resolve(jb), "image/jpeg", quality);
          }
        },
        "image/webp",
        quality
      );
    });

    if (!blob || blob.size >= file.size) {
      return file;
    }

    const ext = blob.type === "image/webp" ? ".webp" : ".jpg";
    const baseName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${baseName}${ext}`, {
      type: blob.type,
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}

export async function compressUploadBatch(
  files: readonly File[],
  options: CompressOptions = {}
): Promise<File[]> {
  const out: File[] = [];
  const total = files.length;
  for (let i = 0; i < total; i++) {
    const compressed = await compressImageFile(files[i]!, {
      maxDimension: options.maxDimension,
      quality: options.quality,
    });
    out.push(compressed);
    options.onProgress?.(i + 1, total);
  }
  return out;
}
