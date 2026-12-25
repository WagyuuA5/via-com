"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminSetUserRoleAction } from "../actions-9c";

interface Props {
  userId: string;
  currentRole: "user" | "admin";
  emailConfirmed: boolean;
  hasVerifiedMfa: boolean;
  isSelf: boolean;
}

export function UserRoleClient({
  userId,
  currentRole,
  emailConfirmed,
  hasVerifiedMfa,
  isSelf,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const targetRole = currentRole === "admin" ? "user" : "admin";
  const canPromote =
    targetRole !== "admin" || (emailConfirmed && hasVerifiedMfa);

  function handleChangeRole(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await adminSetUserRoleAction({
        userId,
        role: targetRole,
        reason,
      });
      if (!res.ok) {
        setFeedback({ type: "err", msg: res.error });
        return;
      }
      setReason("");
      setFeedback({ type: "ok", msg: `Peran berhasil diubah menjadi ${res.data.role}.` });
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Pengaturan Peran (Wajib Sesi MFA AAL2)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge variant={emailConfirmed ? "success" : "warning"}>
            Email: {emailConfirmed ? "Terverifikasi" : "Belum terverifikasi"}
          </Badge>
          <Badge variant={hasVerifiedMfa ? "success" : "warning"}>
            MFA TOTP: {hasVerifiedMfa ? "Aktif" : "Belum aktif"}
          </Badge>
        </div>

        {isSelf ? (
          <p className="text-xs text-muted-foreground">
            Admin tidak dapat mengubah perannya sendiri.
          </p>
        ) : (
          <form onSubmit={handleChangeRole} className="space-y-3">
            {!canPromote && (
              <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                Prasyarat promosi ke Admin belum terpenuhi: email harus terverifikasi DAN pengguna
                harus memiliki faktor MFA TOTP terverifikasi.
              </p>
            )}
            {feedback && (
              <p
                className={`text-xs ${
                  feedback.type === "ok" ? "text-emerald-700" : "text-destructive"
                }`}
              >
                {feedback.msg}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="roleReason">Alasan perubahan peran (wajib, min 5 karakter)</Label>
              <Input
                id="roleReason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: Penugasan operasional tim Via Computama..."
                required
              />
            </div>
            <Button
              type="submit"
              size="sm"
              variant={targetRole === "user" ? "outline" : "primary"}
              disabled={isPending || !canPromote}
            >
              {targetRole === "admin" ? "Promosikan ke Admin" : "Turunkan ke User"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
