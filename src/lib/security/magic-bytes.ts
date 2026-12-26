/**
 * Verifikasi magic bytes (tanda tangan biner) berkas unggahan di sisi server.
 * Mencegah spoofing ekstensi/MIME (mis. berkas HTML/SVG/EXE yang diberi nama .jpg atau .pdf).
 */

function matchesPrefix(buf: Uint8Array, signature: readonly number[], offset = 0): boolean {
  if (buf.length < offset + signature.length) return false;
  for (let i = 0; i < signature.length; i += 1) {
    if (buf[offset + i] !== signature[i]) return false;
  }
  return true;
}

const JPEG_SIG = [0xff, 0xd8, 0xff] as const;
const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const RIFF_SIG = [0x52, 0x49, 0x46, 0x46] as const; // "RIFF"
const WEBP_SIG = [0x57, 0x45, 0x42, 0x50] as const; // "WEBP"
const PDF_SIG = [0x25, 0x50, 0x44, 0x46, 0x2d] as const; // "%PDF-"
const FTYP_SIG = [0x66, 0x74, 0x79, 0x70] as const; // "ftyp"
const AVIF_BRANDS: readonly (readonly number[])[] = [
  [0x61, 0x76, 0x69, 0x66], // "avif"
  [0x61, 0x76, 0x69, 0x73], // "avis"
  [0x6d, 0x69, 0x66, 0x31], // "mif1"
];

export type SupportedUploadMime =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/avif"
  | "application/pdf";

export function verifyFileMagicBytes(
  data: Uint8Array,
  declaredMime: string
): boolean {
  if (!data || data.length < 4) return false;

  switch (declaredMime.toLowerCase()) {
    case "image/jpeg":
      return matchesPrefix(data, JPEG_SIG, 0);
    case "image/png":
      return matchesPrefix(data, PNG_SIG, 0);
    case "image/webp":
      return matchesPrefix(data, RIFF_SIG, 0) && matchesPrefix(data, WEBP_SIG, 8);
    case "image/avif":
      return (
        matchesPrefix(data, FTYP_SIG, 4) &&
        AVIF_BRANDS.some((brand) => matchesPrefix(data, brand, 8))
      );
    case "application/pdf":
      return matchesPrefix(data, PDF_SIG, 0);
    default:
      return false;
  }
}
