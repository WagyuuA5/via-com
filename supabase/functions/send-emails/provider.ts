/**
 * Antarmuka penyedia email transaksional (mudah diganti) + implementasi Resend.
 */

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailProvider {
  readonly name: string;
  send(message: EmailMessage): Promise<{ id?: string }>;
}

export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend";

  constructor(
    private readonly apiKey: string,
    private readonly fromAddress: string
  ) {}

  async send(message: EmailMessage): Promise<{ id?: string }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);

    try {
      const res = await fetch("https://api.resend.com/emails", {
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
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errText = (await res.text().catch(() => "")).slice(0, 200);
        throw new Error(`Resend HTTP ${res.status}: ${errText || res.statusText}`);
      }

      const data = (await res.json().catch(() => ({}))) as { id?: string };
      return { id: data.id };
    } finally {
      clearTimeout(timer);
    }
  }
}
