"use client";

import { useRef, useState, useTransition } from "react";
import { useLocale } from "next-intl";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import { submitContactAction } from "../actions";

const SUBJECT_OPTIONS = [
  { id: "Sewa", en: "Rental" },
  { id: "Pembelian", en: "Purchase" },
  { id: "Servis", en: "Service" },
  { id: "Garansi", en: "Warranty" },
  { id: "Pengantaran", en: "Delivery" },
  { id: "Kerja Sama", en: "Partnership" },
  { id: "Pengaduan", en: "Complaint" },
  { id: "Lainnya", en: "Other" },
] as const;

const INPUT_CLASS =
  "h-[40px] w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#0B1220] placeholder:text-[#64748B] transition-colors focus:border-[#0A3D91] focus:outline-none focus:ring-4 focus:ring-[#0A3D91]/18";

const LABEL_CLASS = "block text-[14px] font-semibold text-[#495057]";

/**
 * Formulir "Kirim Pesan" (Tahap 3 — Bagian 3.3):
 * Kartu putih p-24px, judul 26px/700, 8 pilihan subjek baku, tombol primary-deep 192×40px.
 */
export function ContactForm() {
  const isEn = useLocale() === "en";
  const startedAtRef = useRef<number>(Date.now());
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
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
        setCompany("");
        setEmail("");
        setPhone("");
        setSubject("");
        setMessage("");
        setPrivacyAccepted(false);
        startedAtRef.current = Date.now();
      }
    });
  }

  return (
    <section
      data-contact-form-card=""
      className="rounded-[10px] border border-[#E2E8F0] bg-white p-[24px] shadow-[0_2px_12px_rgba(17,24,39,0.08)]"
    >
      <div className="mb-[28px] flex items-center gap-3">
        <Send
          className="h-6 w-6 shrink-0 text-[#0A3D91]"
          aria-hidden="true"
        />
        <h2 className="text-[26px] font-bold leading-tight text-[#0B1220]">
          {isEn ? "Send a Message" : "Kirim Pesan"}
        </h2>
      </div>

      {result?.ok ? (
        <div
          role="status"
          aria-live="polite"
          className="mb-6 rounded-[10px] border border-[#157F3C]/30 bg-[#F5F8FD] p-5 text-[#0B1220]"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-[#157F3C]"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#0B1220]">
                {isEn ? "Message Sent" : "Pesan Berhasil Dikirim"}
              </p>
              <p className="text-sm text-[#475569]">{result.text}</p>
            </div>
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Honeypot anti-bot */}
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

        {/* Baris 1: Nama Lengkap* & Nama Perusahaan */}
        <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="cnt-name" className={LABEL_CLASS}>
              {isEn ? "Full Name" : "Nama Lengkap"}{" "}
              <span className="text-[#dc3545]" aria-hidden="true">*</span>
            </label>
            <input
              id="cnt-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={120}
              className={INPUT_CLASS}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="cnt-company" className={LABEL_CLASS}>
              {isEn ? "Company Name" : "Nama Perusahaan"}
            </label>
            <input
              id="cnt-company"
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              maxLength={150}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        {/* Baris 2: Email* & Telepon */}
        <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="cnt-email" className={LABEL_CLASS}>
              Email <span className="text-[#dc3545]" aria-hidden="true">*</span>
            </label>
            <input
              id="cnt-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              maxLength={160}
              className={INPUT_CLASS}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="cnt-phone" className={LABEL_CLASS}>
              {isEn ? "Phone" : "Telepon"}
            </label>
            <input
              id="cnt-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={30}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        {/* Baris 3: Subjek* (select 8 pilihan) */}
        <div className="space-y-1.5">
          <label htmlFor="cnt-subject" className={LABEL_CLASS}>
            {isEn ? "Subject" : "Subjek"}{" "}
            <span className="text-[#dc3545]" aria-hidden="true">*</span>
          </label>
          <select
            id="cnt-subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            required
            className={INPUT_CLASS}
          >
            <option value="">
              {isEn ? "Select Subject" : "Pilih Subjek"}
            </option>
            {SUBJECT_OPTIONS.map((opt) => (
              <option key={opt.id} value={isEn ? opt.en : opt.id}>
                {isEn ? opt.en : opt.id}
              </option>
            ))}
          </select>
        </div>

        {/* Baris 4: Pesan* (tinggi 112 px) */}
        <div className="space-y-1.5">
          <label htmlFor="cnt-message" className={LABEL_CLASS}>
            {isEn ? "Message" : "Pesan"}{" "}
            <span className="text-[#dc3545]" aria-hidden="true">*</span>
          </label>
          <textarea
            id="cnt-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
            minLength={10}
            maxLength={2000}
            className="h-[112px] w-full resize-y rounded-[8px] border border-[#E2E8F0] bg-white p-3 text-sm text-[#0B1220] placeholder:text-[#64748B] transition-colors focus:border-[#0A3D91] focus:outline-none focus:ring-4 focus:ring-[#0A3D91]/18"
          />
        </div>

        {/* Centang persetujuan privasi* */}
        <div className="flex items-start gap-2.5 rounded-[8px] border border-[#E2E8F0] bg-[#F5F8FD] p-3">
          <input
            id="cnt-privacy"
            type="checkbox"
            required
            checked={privacyAccepted}
            onChange={(e) => setPrivacyAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#E2E8F0] accent-[#0A3D91]"
          />
          <label
            htmlFor="cnt-privacy"
            className="text-xs leading-relaxed text-[#56657A]"
          >
            {isEn ? (
              <>
                I agree that Via Computama may process my contact details to
                respond to this inquiry in accordance with the{" "}
                <Link
                  href="/kebijakan-privasi"
                  className="font-semibold text-[#0A3D91] hover:underline"
                >
                  Privacy Policy
                </Link>
                . <span className="text-[#dc3545]">*</span>
              </>
            ) : (
              <>
                Saya menyetujui Via Computama memproses data kontak ini untuk
                menanggapi pesan saya sesuai{" "}
                <Link
                  href="/kebijakan-privasi"
                  className="font-semibold text-[#0A3D91] hover:underline"
                >
                  Kebijakan Privasi
                </Link>
                . <span className="text-[#dc3545]">*</span>
              </>
            )}
          </label>
        </div>

        {result && !result.ok ? (
          <p
            role="alert"
            aria-live="polite"
            className="rounded-[8px] border border-[#dc3545]/30 bg-red-50 px-3.5 py-2.5 text-sm text-[#dc3545]"
          >
            {result.text}
          </p>
        ) : null}

        {/* Tombol Kirim Pesan di tengah: 192×40 px pil primary-deep (#061B45), HP lebar penuh */}
        <div className="flex justify-center pt-2">
          <button
            type="submit"
            data-contact-submit=""
            disabled={isPending || !privacyAccepted}
            className="vcom-press inline-flex h-[40px] w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#061B45] px-6 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(10,61,145,0.22)] transition-colors hover:bg-[#0A3D91] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:w-[192px]"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{isEn ? "Send Message" : "Kirim Pesan"}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
