"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { ToastBanner } from "@/components/admin/status-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminUnenrollTotpAction } from "@/features/admin/actions";
import { createClient } from "@/lib/supabase/client";

type TotpFactor = {
  id: string;
  friendly_name?: string;
  status: string;
};

export function MfaSecurityManager({
  initialAal,
  mfaRequired,
}: {
  initialAal: "aal1" | "aal2";
  mfaRequired: boolean;
}) {
  const router = useRouter();
  const [factors, setFactors] = useState<TotpFactor[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrollData, setEnrollData] = useState<{
    factorId: string;
    qrCode: string;
    secret: string;
  } | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [challengeCode, setChallengeCode] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [busy, setBusy] = useState(false);

  async function loadFactors() {
    setLoading(true);
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.mfa.listFactors();
      setFactors((data?.totp ?? []) as TotpFactor[]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadFactors();
  }, []);

  async function handleStartEnroll() {
    setFeedback(null);
    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Via Computama Admin Authenticator",
      });
      if (error || !data) {
        setFeedback({
          ok: false,
          text: error?.message ?? "Gagal memulai pendaftaran TOTP MFA.",
        });
        return;
      }
      setEnrollData({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (!enrollData) return;
    setFeedback(null);
    setBusy(true);
    try {
      const supabase = createClient();
      const { data: chal, error: chalErr } =
        await supabase.auth.mfa.challenge({
          factorId: enrollData.factorId,
        });
      if (chalErr || !chal) {
        setFeedback({
          ok: false,
          text: chalErr?.message ?? "Gagal membuat tantangan MFA.",
        });
        return;
      }
      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId: enrollData.factorId,
        challengeId: chal.id,
        code: verifyCode.trim(),
      });
      if (verErr) {
        setFeedback({
          ok: false,
          text: "Kode TOTP tidak cocok. Periksa jam perangkat & coba lagi.",
        });
        return;
      }
      setEnrollData(null);
      setVerifyCode("");
      setFeedback({
        ok: true,
        text: "MFA TOTP berhasil diaktifkan dan sesi Anda ditingkatkan ke AAL2.",
      });
      await loadFactors();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyExistingSession(factorId: string) {
    setFeedback(null);
    setBusy(true);
    try {
      const supabase = createClient();
      const { data: chal, error: chalErr } =
        await supabase.auth.mfa.challenge({ factorId });
      if (chalErr || !chal) {
        setFeedback({
          ok: false,
          text: chalErr?.message ?? "Gagal memulai verifikasi MFA.",
        });
        return;
      }
      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: chal.id,
        code: challengeCode.trim(),
      });
      if (verErr) {
        setFeedback({
          ok: false,
          text: "Kode OTP salah. Silakan periksa aplikasi authenticator Anda.",
        });
        return;
      }
      setChallengeCode("");
      setFeedback({
        ok: true,
        text: "Sesi berhasil diverifikasi ke AAL2.",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleUnenroll(factorId: string) {
    setFeedback(null);
    setBusy(true);
    try {
      const res = await adminUnenrollTotpAction(factorId);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: res.message ?? "Faktor TOTP telah dihapus." });
      await loadFactors();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const verifiedFactors = factors.filter((f) => f.status === "verified");

  return (
    <div className="space-y-6 max-w-3xl">
      <ToastBanner ok={feedback?.ok ?? false} message={feedback?.text ?? null} />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>Status Sesi MFA Saat Ini</span>
            </span>
            <Badge variant={initialAal === "aal2" ? "success" : "warning"}>
              {initialAal.toUpperCase()}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            Kebijakan MFA Admin (<code>admin_mfa_required</code>):{" "}
            <strong className="text-foreground">
              {mfaRequired ? "WAJIB (AAL2)" : "Opsional (Mode Development)"}
            </strong>
          </p>
          {mfaRequired && initialAal !== "aal2" ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Anda wajib memverifikasi kode TOTP di bawah ini untuk mengakses
                halaman admin lainnya.
              </span>
            </div>
          ) : null}
          <p className="text-xs">
            Catatan: Supabase Auth menggunakan faktor TOTP (Google Authenticator /
            1Password / Authy). Simpan kunci rahasia manual saat mendaftar sebagai
            cadangan pemulihan perangkat.
          </p>
        </CardContent>
      </Card>

      {/* Faktor Terdaftar */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Faktor Authenticator (TOTP)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <p className="text-xs text-muted-foreground">Memuat faktor MFA...</p>
          ) : verifiedFactors.length === 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Belum ada aplikasi authenticator TOTP yang terdaftar pada akun
                admin ini.
              </p>
              {!enrollData ? (
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  isLoading={busy}
                  onClick={handleStartEnroll}
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  <span>Daftarkan TOTP MFA</span>
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-4">
              {verifiedFactors.map((f) => (
                <div
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 p-4"
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2
                      className="h-5 w-5 text-emerald-600"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {f.friendly_name || "Authenticator TOTP"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Status: Terverifikasi
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      busy || (mfaRequired && verifiedFactors.length <= 1)
                    }
                    title={
                      mfaRequired && verifiedFactors.length <= 1
                        ? "Nonaktifkan kebijakan MFA atau tambah faktor TOTP kedua sebelum menghapus faktor terakhir."
                        : undefined
                    }
                    onClick={() => handleUnenroll(f.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                    <span>Hapus Faktor</span>
                  </Button>
                </div>
              ))}

              {initialAal !== "aal2" && verifiedFactors[0] ? (
                <div className="space-y-3 rounded-xl border border-primary/30 bg-surface-subtle/50 p-4">
                  <Label htmlFor="mfa-challenge-code">
                    Verifikasi Sesi ke AAL2 (Masukkan 6 digit kode TOTP)
                  </Label>
                  <div className="flex flex-wrap gap-2">
                    <Input
                      id="mfa-challenge-code"
                      inputMode="numeric"
                      maxLength={6}
                      value={challengeCode}
                      onChange={(e) => setChallengeCode(e.target.value)}
                      placeholder="123456"
                      className="max-w-[180px]"
                    />
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      isLoading={busy}
                      onClick={() =>
                        handleVerifyExistingSession(verifiedFactors[0]!.id)
                      }
                    >
                      Verifikasi Sesi
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {enrollData ? (
            <form
              onSubmit={handleVerifyEnroll}
              className="space-y-4 rounded-2xl border border-border bg-muted/20 p-5"
            >
              <p className="text-sm font-semibold text-foreground">
                Pindai QR Code dengan Aplikasi Authenticator
              </p>
              {/* Supabase mengembalikan data URI SVG resmi untuk QR TOTP */}
              <div className="inline-block rounded-xl border border-border bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={enrollData.qrCode}
                  alt="QR Code Pendaftaran MFA"
                  className="h-44 w-44"
                />
              </div>
              <p className="text-xs text-muted-foreground break-all">
                Kunci cadangan (manual secret):{" "}
                <code className="font-mono font-semibold text-foreground">
                  {enrollData.secret}
                </code>
              </p>
              <div className="max-w-xs space-y-1.5">
                <Label htmlFor="mfa-enroll-code">
                  Masukkan 6 Digit Kode Verifikasi
                </Label>
                <Input
                  id="mfa-enroll-code"
                  inputMode="numeric"
                  maxLength={6}
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="123456"
                  required
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" variant="primary" size="md" isLoading={busy}>
                  Aktifkan & Verifikasi
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setEnrollData(null)}
                  disabled={busy}
                >
                  Batal
                </Button>
              </div>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
