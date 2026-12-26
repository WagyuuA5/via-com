"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { ToastBanner } from "@/components/admin/status-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminUnenrollTotpAction } from "@/features/admin/actions";
import {
  adminGenerateMfaBackupCodesAction,
  adminVerifyMfaBackupCodeAction,
} from "@/features/admin/actions-9c";
import { createClient } from "@/lib/supabase/client";

type TotpFactor = {
  id: string;
  friendly_name?: string;
  status: string;
};

export function MfaSecurityManager({
  initialAal,
  mfaRequired,
  nextAfterVerify,
  initialRemainingBackupCodes = 0,
}: {
  initialAal: "aal1" | "aal2";
  mfaRequired: boolean;
  nextAfterVerify?: string;
  initialRemainingBackupCodes?: number;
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
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [lastTotpSecret, setLastTotpSecret] = useState<string | null>(null);
  const [remainingBackupCount, setRemainingBackupCount] = useState(
    initialRemainingBackupCodes
  );
  const [showBackupVerify, setShowBackupVerify] = useState(false);
  const [backupInput, setBackupInput] = useState("");
  const [copiedBackup, setCopiedBackup] = useState(false);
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
      // Bersihkan faktor belum terverifikasi yang tertunda agar pendaftaran ulang tidak gagal
      const { data: listData } = await supabase.auth.mfa.listFactors();
      for (const f of listData?.all ?? []) {
        if (f.status === "unverified") {
          await supabase.auth.mfa.unenroll({ factorId: f.id });
        }
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Admin Via Computama",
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
        code: verifyCode.replace(/\s+/g, ""),
      });
      if (verErr) {
        setFeedback({
          ok: false,
          text: "Kode 6 digit tidak cocok. Periksa jam perangkat & coba lagi.",
        });
        return;
      }

      const savedSecret = enrollData.secret;
      setLastTotpSecret(savedSecret);
      setEnrollData(null);
      setVerifyCode("");

      // Segera buat 8 kode cadangan sekali pakai begitu sesi meningkat ke AAL2
      const genRes = await adminGenerateMfaBackupCodesAction();
      if (genRes.ok && genRes.data.codes.length > 0) {
        setBackupCodes(genRes.data.codes);
        setRemainingBackupCount(genRes.data.codes.length);
      }

      setFeedback({
        ok: true,
        text: "MFA berhasil diaktifkan! Simpan kode cadangan di bawah ini sebelum melanjutkan.",
      });
      await loadFactors();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyExistingSession(
    e: React.FormEvent,
    factorId: string
  ) {
    e.preventDefault();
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
        code: challengeCode.replace(/\s+/g, ""),
      });
      if (verErr) {
        setFeedback({
          ok: false,
          text: "Kode 6 digit salah. Periksa aplikasi authenticator Anda.",
        });
        return;
      }
      setChallengeCode("");
      setFeedback({
        ok: true,
        text: "Verifikasi MFA berhasil.",
      });
      if (nextAfterVerify) {
        router.push(nextAfterVerify);
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleRegenerateBackupCodes() {
    setFeedback(null);
    setBusy(true);
    try {
      const res = await adminGenerateMfaBackupCodesAction();
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setBackupCodes(res.data.codes);
      setRemainingBackupCount(res.data.codes.length);
      setFeedback({
        ok: true,
        text: "8 kode cadangan baru telah dibuat. Kode lama otomatis hangus.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyBackupCode(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const res = await adminVerifyMfaBackupCodeAction(backupInput);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setBackupInput("");
      setRemainingBackupCount(res.data.remaining);
      setFeedback({
        ok: true,
        text: `Kode cadangan valid dan tercatat di log audit (sisa ${res.data.remaining} kode). Masukkan kunci pemulihan TOTP pada aplikasi authenticator baru Anda untuk menyelesaikan sesi AAL2.`,
      });
    } finally {
      setBusy(false);
    }
  }

  function buildBackupDocumentText(codes: string[]) {
    const lines = [
      "ADMIN VIA COMPUTAMA — KODE CADANGAN MFA",
      `Dicetak: ${new Date().toISOString()}`,
      "",
      "1. Kode Cadangan Sekali Pakai (masing-masing hanya berlaku 1 kali):",
      ...codes.map((c, idx) => `   ${idx + 1}. ${c}`),
    ];
    if (lastTotpSecret) {
      lines.push(
        "",
        "2. Kunci Pemulihan Authenticator TOTP (untuk memindahkan ke HP baru):",
        `   ${lastTotpSecret}`
      );
    }
    lines.push(
      "",
      "Simpan dokumen ini di tempat aman dan jangan dibagikan kepada siapa pun."
    );
    return lines.join("\n");
  }

  async function handleCopyBackupCodes() {
    if (!backupCodes) return;
    try {
      await navigator.clipboard.writeText(buildBackupDocumentText(backupCodes));
      setCopiedBackup(true);
      setTimeout(() => setCopiedBackup(false), 2500);
    } catch {
      setCopiedBackup(false);
    }
  }

  function handleDownloadBackupCodes() {
    if (!backupCodes) return;
    const blob = new Blob([buildBackupDocumentText(backupCodes)], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "via-computama-kode-cadangan-mfa.txt";
    a.click();
    URL.revokeObjectURL(url);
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
      setFeedback({
        ok: true,
        text: res.message ?? "Faktor TOTP telah dihapus.",
      });
      await loadFactors();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const verifiedFactors = factors.filter((f) => f.status === "verified");

  return (
    <div className="max-w-3xl space-y-6">
      <ToastBanner
        ok={feedback?.ok ?? false}
        message={feedback?.text ?? null}
      />

      {/* KARTU KODE CADANGAN BARU (Tampil sesaat setelah aktivasi / regenerasi) */}
      {backupCodes && backupCodes.length > 0 ? (
        <Card className="border-emerald-500/50 bg-emerald-50/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-emerald-950">
              <KeyRound className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              <span>Simpan Kode Cadangan MFA Anda (Hanya Ditampilkan Sekali)</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <p className="text-xs text-emerald-900">
              Simpan 8 kode cadangan sekali pakai ini di tempat aman. Setiap
              kode hanya dapat digunakan satu kali bila Anda berganti perangkat.
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {backupCodes.map((code) => (
                <div
                  key={code}
                  className="rounded-lg border border-emerald-600/25 bg-white px-3 py-2 text-center font-mono text-sm font-bold tracking-wider text-slate-900"
                >
                  {code}
                </div>
              ))}
            </div>
            {lastTotpSecret ? (
              <p className="text-xs text-slate-700 break-all">
                Kunci pemulihan TOTP (ikut tersimpan saat unduh):{" "}
                <code className="rounded bg-white px-1.5 py-0.5 font-mono font-semibold">
                  {lastTotpSecret}
                </code>
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyBackupCodes}
              >
                {copiedBackup ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Salin Semua</span>
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadBackupCodes}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Unduh .txt</span>
              </Button>
              {nextAfterVerify ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => router.push(nextAfterVerify)}
                >
                  Sudah Disimpan — Lanjut ke Dashboard
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* LANGKAH VERIFIKASI CEPAT SATU KOLOM (ketika sudah punya faktor tetapi sesi masih AAL1) */}
      {!loading && verifiedFactors[0] && initialAal !== "aal2" ? (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span>Langkah 2: Masukkan Kode MFA (6 Digit)</span>
              <Badge variant="warning">Wajib Verifikasi</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) =>
                handleVerifyExistingSession(e, verifiedFactors[0]!.id)
              }
              className="space-y-3"
            >
              <div className="max-w-xs space-y-1.5">
                <Label htmlFor="mfa-challenge-code">
                  Kode dari Aplikasi Authenticator
                </Label>
                <Input
                  id="mfa-challenge-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  value={challengeCode}
                  onChange={(e) =>
                    setChallengeCode(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="123456"
                  className="font-mono text-base tracking-widest"
                  required
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={busy}
              >
                Verifikasi & Masuk Panel Admin
              </Button>
            </form>

            <div className="border-t border-border pt-3">
              <button
                type="button"
                onClick={() => setShowBackupVerify((v) => !v)}
                className="text-xs font-medium text-primary hover:underline"
              >
                {showBackupVerify
                  ? "Sembunyikan kolom kode cadangan"
                  : "Gunakan kode cadangan sekali pakai"}
              </button>
              {showBackupVerify ? (
                <form
                  onSubmit={handleVerifyBackupCode}
                  className="mt-3 flex flex-wrap items-end gap-2"
                >
                  <div className="space-y-1">
                    <Label htmlFor="mfa-backup-input" className="text-xs">
                      Kode Cadangan (XXXX-XXXX)
                    </Label>
                    <Input
                      id="mfa-backup-input"
                      value={backupInput}
                      onChange={(e) => setBackupInput(e.target.value)}
                      placeholder="ABCD-2345"
                      maxLength={12}
                      className="max-w-[180px] font-mono uppercase"
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    isLoading={busy}
                  >
                    Verifikasi Kode Cadangan
                  </Button>
                </form>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* STATUS & PENDAFTARAN MFA MUDAH (QR + 1 KOLOM KODE + KODE CADANGAN) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>Pengaturan Authenticator & Kode Cadangan</span>
            </span>
            <Badge variant={initialAal === "aal2" ? "success" : "warning"}>
              {initialAal === "aal2" ? "MFA Aktif (AAL2)" : "Belum AAL2"}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {mfaRequired && initialAal !== "aal2" && verifiedFactors.length === 0 ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Akun admin wajib mengaktifkan MFA sebelum dapat membuka menu
                pengelolaan lainnya. Pindai QR di bawah ini dengan Google
                Authenticator, Authy, atau 1Password.
              </span>
            </div>
          ) : null}

          {loading ? (
            <p className="text-xs text-muted-foreground">
              Memuat status keamanan...
            </p>
          ) : verifiedFactors.length === 0 ? (
            <div className="space-y-4">
              {!enrollData ? (
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  isLoading={busy}
                  onClick={handleStartEnroll}
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  <span>Tampilkan QR Code MFA</span>
                </Button>
              ) : (
                <form
                  onSubmit={handleVerifyEnroll}
                  className="space-y-4 rounded-2xl border border-border bg-muted/20 p-5"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      1. Pindai QR Code dengan Aplikasi Authenticator
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Buka Google Authenticator / Authy / Microsoft
                      Authenticator di ponsel Anda lalu pindai gambar ini.
                    </p>
                  </div>

                  <div className="inline-block rounded-xl border border-border bg-white p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={enrollData.qrCode}
                      alt="QR Code Pendaftaran MFA"
                      className="h-44 w-44"
                    />
                  </div>

                  <p className="text-xs text-muted-foreground break-all">
                    Tidak bisa memindai kamera? Ketik kode manual:{" "}
                    <code className="rounded bg-muted px-1.5 py-0.5 font-mono font-semibold text-foreground">
                      {enrollData.secret}
                    </code>
                  </p>

                  <div className="max-w-xs space-y-1.5">
                    <Label htmlFor="mfa-enroll-code">
                      2. Masukkan Kode 6 Digit dari Aplikasi
                    </Label>
                    <Input
                      id="mfa-enroll-code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      autoFocus
                      maxLength={6}
                      value={verifyCode}
                      onChange={(e) =>
                        setVerifyCode(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="123456"
                      className="font-mono text-base tracking-widest"
                      required
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      isLoading={busy}
                    >
                      Aktifkan MFA & Buat Kode Cadangan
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
              )}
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
                        Status: Terverifikasi · Kode cadangan tersisa:{" "}
                        <strong>{remainingBackupCount}</strong>
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {initialAal === "aal2" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={handleRegenerateBackupCodes}
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Buat Ulang Kode Cadangan</span>
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={
                        busy || (mfaRequired && verifiedFactors.length <= 1)
                      }
                      title={
                        mfaRequired && verifiedFactors.length <= 1
                          ? "MFA wajib aktif pada akun pengelola."
                          : undefined
                      }
                      onClick={() => handleUnenroll(f.id)}
                    >
                      <Trash2
                        className="h-3.5 w-3.5 text-destructive"
                        aria-hidden="true"
                      />
                      <span>Hapus</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
