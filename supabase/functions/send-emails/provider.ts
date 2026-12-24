/**
 * Antarmuka penyedia email transaksional + implementasi:
 * - ResendEmailProvider (EMAIL_PROVIDER=resend, butuh domain terverifikasi)
 * - GmailScriptProvider (EMAIL_PROVIDER=gmail_script, gratis tanpa domain via Google Apps Script)
 * - LogEmailProvider    (EMAIL_PROVIDER=log, mode uji tanpa pengiriman)
 *
 * Tidak pernah mencatat isi email atau rahasia ke log.
 */

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export interface EmailProvider {
  readonly name: string;
  send(message: EmailMessage): Promise<{ id?: string; remaining?: number }>;
}

export type EmailErrorCode =
  | "quota_exceeded"
  | "unauthorized"
  | "invalid"
  | "timeout"
  | "upstream_error";

export class EmailSendError extends Error {
  constructor(
    public readonly code: EmailErrorCode,
    message: string
  ) {
    super(message);
    this.name = "EmailSendError";
  }
}

/**
 * Menghitung timestamp ISO untuk pukul 08:00 WIB (UTC+7) hari berikutnya
 * berdasarkan waktu Jakarta saat ini. Dipakai saat `quota_exceeded` agar
 * email kembali antre (`queued`) tanpa ditandai gagal.
 */
export function computeNextJakartaMorningIso(now: Date = new Date()): string {
  const jakartaOffsetMs = 7 * 60 * 60 * 1000;
  const jakartaNow = new Date(now.getTime() + jakartaOffsetMs);
  const nextUtcMs =
    Date.UTC(
      jakartaNow.getUTCFullYear(),
      jakartaNow.getUTCMonth(),
      jakartaNow.getUTCDate() + 1,
      8,
      0,
      0,
      0
    ) - jakartaOffsetMs;
  return new Date(nextUtcMs).toISOString();
}

export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend";

  constructor(
    private readonly apiKey: string,
    private readonly fromAddress: string,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  async send(message: EmailMessage): Promise<{ id?: string }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);

    try {
      const res = await this.fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: this.fromAddress,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
          ...(message.replyTo ? { reply_to: message.replyTo } : {}),
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errText = (await res.text().catch(() => "")).slice(0, 200);
        throw new EmailSendError(
          res.status === 429 ? "quota_exceeded" : "upstream_error",
          `Resend HTTP ${res.status}: ${errText || res.statusText}`
        );
      }

      const data = (await res.json().catch(() => ({}))) as { id?: string };
      return { id: data.id };
    } catch (err) {
      if (err instanceof EmailSendError) throw err;
      if (err instanceof DOMException && err.name === "AbortError") {
        throw new EmailSendError("timeout", "Resend request timed out");
      }
      throw new EmailSendError(
        "upstream_error",
        err instanceof Error ? err.message : "resend_error"
      );
    } finally {
      clearTimeout(timer);
    }
  }
}

export class GmailScriptProvider implements EmailProvider {
  readonly name = "gmail_script";

  constructor(
    private readonly relayUrl: string,
    private readonly relaySecret: string,
    private readonly defaultReplyTo = "viacomputertangerang@gmail.com",
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly timeoutMs = 10_000
  ) {}

  async send(message: EmailMessage): Promise<{ id?: string; remaining?: number }> {
    const url = this.relayUrl.trim();
    const secret = this.relaySecret.trim();

    if (!url.startsWith("https://") || secret.length < 16) {
      throw new EmailSendError(
        "unauthorized",
        "Relay Gmail Apps Script belum dikonfigurasi dengan aman (HTTPS & rahasia >= 16 karakter)."
      );
    }

    const targetUrl = `${url}${url.includes("?") ? "&" : "?"}secret=${encodeURIComponent(secret)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await this.fetchImpl(targetUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Relay-Secret": secret,
        },
        body: JSON.stringify({
          to: message.to,
          subject: message.subject,
          html: message.html,
          text: message.text,
          replyTo: message.replyTo || this.defaultReplyTo,
        }),
        signal: controller.signal,
      });

      if (res.status === 401 || res.status === 403) {
        throw new EmailSendError("unauthorized", `Relay HTTP ${res.status}`);
      }
      if (res.status === 429) {
        throw new EmailSendError("quota_exceeded", "Relay daily quota exceeded");
      }
      if (res.status === 400) {
        throw new EmailSendError("invalid", "Relay rejected payload (HTTP 400)");
      }

      let data: unknown;
      try {
        data = await res.json();
      } catch {
        throw new EmailSendError("invalid", `Relay non-JSON response (HTTP ${res.status})`);
      }

      if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new EmailSendError("invalid", "Relay returned invalid JSON shape");
      }

      const body = data as {
        ok?: boolean;
        error?: string;
        remaining?: number;
        id?: string;
      };

      if (body.ok === true) {
        return {
          id: typeof body.id === "string" ? body.id : "gmail_script",
          remaining: typeof body.remaining === "number" ? body.remaining : undefined,
        };
      }

      const errCode = (body.error ?? "").toLowerCase();
      if (errCode === "quota_exceeded") {
        throw new EmailSendError("quota_exceeded", "Relay quota_exceeded");
      }
      if (errCode === "unauthorized") {
        throw new EmailSendError("unauthorized", "Relay unauthorized");
      }
      if (errCode === "invalid") {
        throw new EmailSendError("invalid", "Relay invalid payload");
      }

      throw new EmailSendError(
        "upstream_error",
        `Relay error: ${errCode || `HTTP ${res.status}`}`
      );
    } catch (err) {
      if (err instanceof EmailSendError) throw err;
      if (
        (err instanceof DOMException && err.name === "AbortError") ||
        (err instanceof Error && err.name === "AbortError")
      ) {
        throw new EmailSendError("timeout", "Relay request timed out (10s)");
      }
      throw new EmailSendError(
        "upstream_error",
        err instanceof Error ? err.message : "relay_network_error"
      );
    } finally {
      clearTimeout(timer);
    }
  }
}

export class LogEmailProvider implements EmailProvider {
  readonly name = "log";

  async send(): Promise<{ id?: string }> {
    // Sengaja tidak mencatat isi email atau alamat penerima (zero-PII)
    return { id: "log-only" };
  }
}
