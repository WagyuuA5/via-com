/**
 * Satu-satunya utilitas sanitasi path redirect (`?next=...`) untuk mencegah Open Redirect.
 * Menolak protokol eksternal, `//evil.com`, `/\evil.com`, backslash, karakter kontrol,
 * skema `javascript:` / `data:`, serta variasi URL-encoded.
 */
export function sanitizeRedirectPath(
  nextParam: string | null | undefined,
  fallback = "/akun"
): string {
  if (!nextParam) return fallback;

  const trimmed = nextParam.trim();
  if (!trimmed || trimmed.length > 512) return fallback;

  // Tolak karakter kontrol atau backslash mentah
  if (/[\r\n\t\0\\]/.test(trimmed)) return fallback;

  // Wajib diawali tepat satu '/'
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;

  // Tolak pola berbahaya dalam bentuk ter-decode maupun mentah
  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return fallback;
  }

  if (
    /[\r\n\t\0\\]/.test(decoded) ||
    decoded.startsWith("//") ||
    /^\/+(?:https?|javascript|data|vbscript):/i.test(decoded)
  ) {
    return fallback;
  }

  try {
    const base = "https://v-com.local";
    const parsed = new URL(trimmed, base);
    if (parsed.origin !== base) return fallback;
    if (!parsed.pathname.startsWith("/") || parsed.pathname.startsWith("//")) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
