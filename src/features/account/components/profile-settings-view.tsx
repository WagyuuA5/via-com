"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, KeyRound, LogOut, Mail, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  changeEmailAction,
  changePasswordAction,
  signOutAllDevicesAction,
  updateProfileAction,
} from "../actions";

type Props = {
  initialProfile: {
    fullName: string;
    email: string;
    phone: string;
    companyName: string;
    jobTitle: string;
  };
};

export function ProfileSettingsView({ initialProfile }: Props) {
  const [fullName, setFullName] = useState(initialProfile.fullName);
  const [phone, setPhone] = useState(initialProfile.phone);
  const [companyName, setCompanyName] = useState(initialProfile.companyName);
  const [jobTitle, setJobTitle] = useState(initialProfile.jobTitle);
  const [profileMsg, setProfileMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [newEmail, setNewEmail] = useState("");
  const [emailMsg, setEmailMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [isPending, startTransition] = useTransition();

  function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    startTransition(async () => {
      const res = await updateProfileAction({
        fullName,
        phone,
        companyName,
        jobTitle,
      });
      setProfileMsg({
        ok: res.success,
        text: res.message ?? (res.success ? "Tersimpan." : "Gagal menyimpan."),
      });
    });
  }

  function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPasswordMsg(null);
    startTransition(async () => {
      const res = await changePasswordAction({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setPasswordMsg({
        ok: res.success,
        text:
          res.message ??
          (res.success
            ? "Kata sandi berhasil diperbarui."
            : "Gagal memperbarui kata sandi."),
      });
      if (res.success) {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    });
  }

  function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setEmailMsg(null);
    startTransition(async () => {
      const res = await changeEmailAction({ newEmail });
      setEmailMsg({
        ok: res.success,
        text: res.message ?? "Permintaan perubahan email diproses.",
      });
      if (res.success) setNewEmail("");
    });
  }

  return (
    <div className="space-y-6">
      {/* 1. Data Profil */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <User className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>Informasi Profil</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prof-fullname">Nama Lengkap</Label>
                <Input
                  id="prof-fullname"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  maxLength={120}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-phone">Nomor Telepon / WhatsApp</Label>
                <Input
                  id="prof-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={30}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-company">Perusahaan / Instansi</Label>
                <Input
                  id="prof-company"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  maxLength={150}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-job">Jabatan</Label>
                <Input
                  id="prof-job"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="IT Manager / Procurement"
                  maxLength={100}
                />
              </div>
            </div>

            {profileMsg ? (
              <p
                role={profileMsg.ok ? "status" : "alert"}
                className={`flex items-center gap-1.5 text-xs font-medium ${
                  profileMsg.ok
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-destructive"
                }`}
              >
                {profileMsg.ok ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : null}
                <span>{profileMsg.text}</span>
              </p>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isPending}
              disabled={isPending}
            >
              Simpan Perubahan Profil
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* 2. Ganti Kata Sandi */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <KeyRound className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>Ubah Kata Sandi</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="pw-current">Kata Sandi Saat Ini</Label>
                <Input
                  id="pw-current"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pw-new">Kata Sandi Baru (min. 8)</Label>
                <Input
                  id="pw-new"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pw-confirm">Konfirmasi Kata Sandi Baru</Label>
                <Input
                  id="pw-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
            </div>

            {passwordMsg ? (
              <p
                role={passwordMsg.ok ? "status" : "alert"}
                className={`text-xs font-medium ${
                  passwordMsg.ok
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-destructive"
                }`}
              >
                {passwordMsg.text}
              </p>
            ) : null}

            <Button
              type="submit"
              variant="outline"
              size="md"
              isLoading={isPending}
              disabled={isPending}
            >
              Perbarui Kata Sandi
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* 3. Ubah Alamat Email */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Mail className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>Ubah Alamat Email</span>
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Email saat ini: <strong>{initialProfile.email}</strong>. Email lama
            tetap berlaku sampai Anda mengonfirmasi tautan yang dikirim ke email
            baru.
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <div className="max-w-md space-y-1.5">
              <Label htmlFor="new-email">Alamat Email Baru</Label>
              <Input
                id="new-email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="nama@perusahaan.co.id"
                required
              />
            </div>

            {emailMsg ? (
              <p
                role={emailMsg.ok ? "status" : "alert"}
                className={`text-xs font-medium ${
                  emailMsg.ok
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-destructive"
                }`}
              >
                {emailMsg.text}
              </p>
            ) : null}

            <Button
              type="submit"
              variant="outline"
              size="md"
              isLoading={isPending}
              disabled={isPending}
            >
              Kirim Tautan Konfirmasi Email
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* 4. Keamanan Sesi */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <LogOut className="h-5 w-5 text-destructive" aria-hidden="true" />
            <span>Keluar dari Semua Perangkat</span>
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Mengakhiri seluruh sesi login aktif Anda di browser maupun perangkat
            lain.
          </p>
        </CardHeader>
        <CardContent>
          <form action={signOutAllDevicesAction}>
            <Button type="submit" variant="outline" size="md">
              Keluar dari Semua Perangkat
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
