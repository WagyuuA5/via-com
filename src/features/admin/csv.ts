/**
 * Pembuat CSV aman dari CSV/Formula Injection (CWE-1236).
 * Setiap sel string yang diawali =, +, -, @, tab, atau CR diberi awalan kutip tunggal (').
 */
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (FORMULA_PREFIX_RE.test(text)) {
    text = `'${text}`;
  }
  const escaped = text.replace(/"/g, '""');
  return /[",\n\r]/.test(escaped) || text.startsWith("'")
    ? `"${escaped}"`
    : escaped;
}

export function buildCsvDocument(
  headers: string[],
  rows: unknown[][]
): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(",");
  const bodyLines = rows.map((row) =>
    row.map((cell) => sanitizeCsvCell(cell)).join(",")
  );
  // BOM UTF-8 agar Excel membaca karakter Indonesia dengan benar
  return "\uFEFF" + [headerLine, ...bodyLines].join("\r\n");
}
