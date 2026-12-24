"use client";

import { useRef, useState, useTransition } from "react";
import { useLocale } from "next-intl";
import { CheckCircle2, Send } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitContactAction } from "../actions";

export function ContactForm() {
  const isEn = useLocale() === "en";
  const startedAtRef = useRef<number>(Date.now());
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);

    startTransition(async () => {
      const res = await submitContactAction({
        name,
        email,
        phone,
        company,
        subject,
        message,
        website,
        startedAt: startedAtRef.current,
      });

      setResult({ ok: res.success, text: res.message });
      if (res.success) {
        setName("");
        setEmail("");
        setPhone("");
        setCompany("");
        setSubject("");
        setMessage("");
        setPrivacyAccepted(false);
        startedAtRef.current = Date.now();
      }
    });
  }

  return (
    <Card className="border-border/80 shadow-xs">
      <CardHeader>
        <CardTitle className="text-lg">
          {isEn ? "Send Us a Message" : "Kirim Pesan ke Tim Via Computer"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Honeypot */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="contact-website-hp">Website</label>
            <input
              id="contact-website-hp"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cnt-name">{isEn ? "Full Name" : "Nama Lengkap"}</Label>
              <Input
                id="cnt-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={120}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cnt-email">Email</Label>
              <Input
                id="cnt-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                maxLength={160}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cnt-phone">
                {isEn ? "Phone / WhatsApp (Optional)" : "Telepon / WhatsApp (Opsional)"}
              </Label>
              <Input
                id="cnt-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={30}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cnt-company">
                {isEn ? "Company (Optional)" : "Perusahaan (Opsional)"}
              </Label>
              <Input
                id="cnt-company"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                maxLength={150}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cnt-subject">{isEn ? "Subject" : "Subjek"}</Label>
            <Input
              id="cnt-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              maxLength={160}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cnt-message">
              {isEn ? "Message (min. 10 characters)" : "Pesan (min. 10 karakter)"}
            </Label>
            <Textarea
              id="cnt-message"
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              minLength={10}
              maxLength={2000}
            />
          </div>

          {result ? (
            <p
              role={result.ok ? "status" : "alert"}
              aria-live="polite"
              className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
                result.ok
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                  : "border-destructive/30 bg-destructive-subtle/60 text-destructive"
              }`}
            >
              {result.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : null}
              <span>{result.text}</span>
            </p>
          ) : null}

          <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface-muted/50 p-3">
            <input
              id="cnt-privacy"
              type="checkbox"
              required
              checked={privacyAccepted}
              onChange={(e) => setPrivacyAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
            />
            <label
              htmlFor="cnt-privacy"
              className="text-xs leading-relaxed text-muted-foreground"
            >
              {isEn ? (
                <>
                  I agree that Via Computer may process my contact details to
                  respond to this inquiry in accordance with the{" "}
                  <Link
                    href="/kebijakan-privasi"
                    className="font-semibold text-primary hover:underline"
                  >
                    Privacy Policy
                  </Link>
                  . *
                </>
              ) : (
                <>
                  Saya menyetujui Via Computer memproses data kontak ini untuk
                  menanggapi pesan saya sesuai{" "}
                  <Link
                    href="/kebijakan-privasi"
                    className="font-semibold text-primary hover:underline"
                  >
                    Kebijakan Privasi
                  </Link>
                  . *
                </>
              )}
            </label>
          </div>

          <Button
            type="submit"
            variant="gradient"
            size="lg"
            isLoading={isPending}
            disabled={isPending || !privacyAccepted}
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{isEn ? "Send Message" : "Kirim Pesan"}</span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
