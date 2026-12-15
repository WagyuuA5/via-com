/**
 * Logika validasi murni yang setara dengan docs/email/apps-script/Code.gs
 * agar seluruh aturan validasi relay dapat diuji unit secara otomatis di Vitest.
 */

export const RELAY_MAX_SUBJECT_LEN = 150;
export const RELAY_MAX_BODY_BYTES = 100 * 1024; // 100 kB
const SINGLE_EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/;

export function timingSafeSecretEqual(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const lenA = a.length;
  const lenB = b.length;
  const maxLen = Math.max(lenA, lenB);
  let diff = lenA ^ lenB;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < lenA ? a.charCodeAt(i) : 0;
    const cb = i < lenB ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0 && lenA > 0;
}

export type RelayValidationResult =
  | { ok: true; to: string; subject: string; html: string; text: string }
  | { ok: false; error: "invalid" };

export function validateRelayPayload(raw: unknown): RelayValidationResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "invalid" };
  }
  const p = raw as Record<string, unknown>;
  const to = typeof p.to === "string" ? p.to.trim() : "";
  const subject = typeof p.subject === "string" ? p.subject.trim() : "";
  const html = typeof p.html === "string" ? p.html : "";
  const text = typeof p.text === "string" ? p.text : "";

  if (
    !SINGLE_EMAIL_RE.test(to) ||
    !subject ||
    subject.length > RELAY_MAX_SUBJECT_LEN ||
    html.length + text.length > RELAY_MAX_BODY_BYTES ||
    (!html && !text)
  ) {
    return { ok: false, error: "invalid" };
  }

  return { ok: true, to, subject, html, text };
}
