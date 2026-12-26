import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyFileMagicBytes } from "../magic-bytes";
import { sanitizeRedirectPath } from "../safe-redirect";
import { verifyTurnstileToken } from "../turnstile";

describe("verifyFileMagicBytes", () => {
  it("menerima signature valid JPEG, PNG, WEBP, AVIF, dan PDF", () => {
    expect(
      verifyFileMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]), "image/jpeg")
    ).toBe(true);
    expect(
      verifyFileMagicBytes(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
        "image/png"
      )
    ).toBe(true);
    expect(
      verifyFileMagicBytes(
        new Uint8Array([
          0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
        ]),
        "image/webp"
      )
    ).toBe(true);
    expect(
      verifyFileMagicBytes(
        new Uint8Array([
          0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66,
        ]),
        "image/avif"
      )
    ).toBe(true);
    expect(
      verifyFileMagicBytes(
        new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]),
        "application/pdf"
      )
    ).toBe(true);
  });

  it("menolak spoofing HTML/SVG/EXE yang mengaku JPEG atau PDF", () => {
    const htmlBytes = new TextEncoder().encode("<script>alert(1)</script>");
    const svgBytes = new TextEncoder().encode("<svg onload=alert(1)></svg>");
    const exeBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);

    expect(verifyFileMagicBytes(htmlBytes, "image/jpeg")).toBe(false);
    expect(verifyFileMagicBytes(svgBytes, "image/png")).toBe(false);
    expect(verifyFileMagicBytes(exeBytes, "application/pdf")).toBe(false);
    expect(verifyFileMagicBytes(new Uint8Array([]), "image/jpeg")).toBe(false);
    expect(verifyFileMagicBytes(htmlBytes, "image/svg+xml")).toBe(false);
  });
});

describe("sanitizeRedirectPath", () => {
  it("menerima path lokal yang sah termasuk query & hash", () => {
    expect(sanitizeRedirectPath("/akun")).toBe("/akun");
    expect(sanitizeRedirectPath("/en/sewa?kategori=laptop#top")).toBe(
      "/en/sewa?kategori=laptop#top"
    );
    expect(sanitizeRedirectPath("/admin/rfq")).toBe("/admin/rfq");
  });

  it("menolak Open Redirect (//evil.com, /\\evil.com, https://, javascript:, encoded)", () => {
    expect(sanitizeRedirectPath("//evil.com")).toBe("/akun");
    expect(sanitizeRedirectPath("/\\evil.com")).toBe("/akun");
    expect(sanitizeRedirectPath("https://evil.com/phish")).toBe("/akun");
    expect(sanitizeRedirectPath("javascript:alert(1)")).toBe("/akun");
    expect(sanitizeRedirectPath("/javascript:alert(1)")).toBe("/akun");
    expect(sanitizeRedirectPath("/%2f%2fevil.com")).toBe("/akun");
    expect(sanitizeRedirectPath("/%5cevil.com")).toBe("/akun");
    expect(sanitizeRedirectPath("/akun\r\nSet-Cookie: a=1")).toBe("/akun");
    expect(sanitizeRedirectPath("", "/en/akun")).toBe("/en/akun");
    expect(sanitizeRedirectPath(null, "/en/akun")).toBe("/en/akun");
  });
});

describe("verifyTurnstileToken", () => {
  const origSecret = process.env.TURNSTILE_SECRET_KEY;
  const origSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  afterEach(() => {
    if (origSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = origSecret;
    if (origSiteKey === undefined) delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    else process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = origSiteKey;
    vi.restoreAllMocks();
  });

  it("melewati verifikasi bila key belum dikonfigurasi di dev", async () => {
    delete process.env.TURNSTILE_SECRET_KEY;
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    const res = await verifyTurnstileToken(undefined);
    expect(res).toEqual({ ok: true, skipped: true });
  });

  it("menolak (fail-closed) bila site key ada namun secret kosong", async () => {
    delete process.env.TURNSTILE_SECRET_KEY;
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "0x4AAAAAAA_test";
    const res = await verifyTurnstileToken("tok");
    expect(res.ok).toBe(false);
  });

  it("menolak token kosong bila TURNSTILE_SECRET_KEY aktif", async () => {
    process.env.TURNSTILE_SECRET_KEY = "0x4AAAAAAA_secret";
    const res = await verifyTurnstileToken("");
    expect(res.ok).toBe(false);
  });

  it("memverifikasi ke siteverify ketika TURNSTILE_SECRET_KEY aktif", async () => {
    process.env.TURNSTILE_SECRET_KEY = "0x4AAAAAAA_secret";
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), { status: 200 })
    );
    const okRes = await verifyTurnstileToken("valid-token", "1.2.3.4");
    expect(okRes).toEqual({ ok: true });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ success: false }), { status: 200 })
    );
    const badRes = await verifyTurnstileToken("bad-token", "1.2.3.4");
    expect(badRes.ok).toBe(false);
  });
});
