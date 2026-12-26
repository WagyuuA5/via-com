import { describe, expect, it } from "vitest";
import {
  EmailSendError,
  GmailScriptProvider,
  computeNextJakartaMorningIso,
} from "../../../../supabase/functions/send-emails/provider";
import {
  RELAY_MAX_BODY_BYTES,
  RELAY_MAX_SUBJECT_LEN,
  timingSafeSecretEqual,
  validateRelayPayload,
} from "../../email/relay-validator";

const SAMPLE_MSG = {
  to: "customer@example.com",
  subject: "[Via Computama] Konfirmasi Pesanan #ORD-001",
  html: "<p>Terima kasih.</p>",
  text: "Terima kasih.",
};

describe("GmailScriptProvider & relay validation (Phase 12 Part 4)", () => {
  it("sends secret in POST JSON body (not query string) and returns remaining quota", async () => {
    const mockFetch: typeof fetch = async (url, init) => {
      expect(String(url)).not.toContain("secret=");
      const headers = init?.headers as Record<string, string>;
      expect(headers["X-Relay-Secret"]).toBe("super-secret-relay-key-123456");
      const body = JSON.parse(String(init?.body ?? "{}")) as { secret?: string };
      expect(body.secret).toBe("super-secret-relay-key-123456");
      return new Response(JSON.stringify({ ok: true, remaining: 89 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const provider = new GmailScriptProvider(
      "https://script.google.com/macros/s/test/exec",
      "super-secret-relay-key-123456",
      "viacomputertangerang@gmail.com",
      mockFetch
    );
    const res = await provider.send(SAMPLE_MSG);
    expect(res.remaining).toBe(89);
  });

  it("maps quota_exceeded, unauthorized, timeout, and invalid JSON responses", async () => {
    const makeProvider = (fn: typeof fetch, timeoutMs = 10_000) =>
      new GmailScriptProvider(
        "https://script.google.com/macros/s/test/exec",
        "super-secret-relay-key-123456",
        "viacomputertangerang@gmail.com",
        fn,
        timeoutMs
      );

    await expect(
      makeProvider(async () =>
        new Response(JSON.stringify({ ok: false, error: "quota_exceeded" }), {
          status: 200,
        })
      ).send(SAMPLE_MSG)
    ).rejects.toMatchObject({ code: "quota_exceeded" });

    await expect(
      makeProvider(async () => new Response("nope", { status: 401 })).send(
        SAMPLE_MSG
      )
    ).rejects.toMatchObject({ code: "unauthorized" });

    await expect(
      makeProvider(async () => new Response("<html>not json</html>", { status: 200 })).send(
        SAMPLE_MSG
      )
    ).rejects.toMatchObject({ code: "invalid" });

    await expect(
      makeProvider(
        (_u, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              reject(new DOMException("Aborted", "AbortError"));
            });
          }),
        20
      ).send(SAMPLE_MSG)
    ).rejects.toBeInstanceOf(EmailSendError);
  });

  it("computes next 08:00 WIB (01:00 UTC) cleanly", () => {
    // 2026-12-15 15:00 WIB = 2026-12-15T08:00:00Z -> next day 08:00 WIB = 2026-12-16T01:00:00.000Z
    expect(computeNextJakartaMorningIso(new Date("2026-12-15T08:00:00Z"))).toBe(
      "2026-12-16T01:00:00.000Z"
    );
  });

  it("validates relay payload and constant-time secret comparison", () => {
    expect(timingSafeSecretEqual("abc123", "abc123")).toBe(true);
    expect(timingSafeSecretEqual("abc123", "abc124")).toBe(false);
    expect(timingSafeSecretEqual("", "")).toBe(false);

    expect(validateRelayPayload(SAMPLE_MSG).ok).toBe(true);
    // Reject multiple recipients
    expect(
      validateRelayPayload({ ...SAMPLE_MSG, to: "a@b.com,c@d.com" }).ok
    ).toBe(false);
    // Reject subject > 150 chars
    expect(
      validateRelayPayload({
        ...SAMPLE_MSG,
        subject: "x".repeat(RELAY_MAX_SUBJECT_LEN + 1),
      }).ok
    ).toBe(false);
    // Reject body > 100 kB
    expect(
      validateRelayPayload({
        ...SAMPLE_MSG,
        html: "a".repeat(RELAY_MAX_BODY_BYTES + 1),
      }).ok
    ).toBe(false);
  });
});
