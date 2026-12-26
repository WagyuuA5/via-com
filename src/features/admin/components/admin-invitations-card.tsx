"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy, Link2, ShieldAlert, UserPlus, XCircle } from "lucide-react";
import { ToastBanner } from "@/components/admin/status-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  adminCreateInvitationAction,
  adminRevokeInvitationAction,
} from "@/features/admin/actions-9c";
import type { AdminInvitationRow } from "@/features/admin/queries-9c";
import { formatOrderDateTime } from "@/features/orders/utils";

function resolveInvitationStatus(
  row: AdminInvitationRow
): { label: string; variant: "success" | "secondary" | "warning" } {
  if (row.used_at) return { label: "Terpakai", variant: "secondary" };
  if (row.revoked_at) return { label: "Dibatalkan", variant: "warning" };
  if (Date.parse(row.expires_at) <= Date.now()) {
    return { label: "Kedaluwarsa", variant: "warning" };
  }
  return { label: "Aktif", variant: "success" };
}

export function AdminInvitationsCard({
  invitations,
  currentAal,
  securityHref,
}: {
  invitations: AdminInvitationRow[];
  currentAal: "aal1" | "aal2";
  securityHref: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [createdInvite, setCreatedInvite] = useState<{
    email: string;
    inviteUrl: string;
    expiresAt: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setCreatedInvite(null);
    setCopied(false);

    startTransition(async () => {
      const res = await adminCreateInvitationAction(email);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setEmail("");
      setCreatedInvite({
        email: res.data.email,
        inviteUrl: res.data.inviteUrl,
        expiresAt: res.data.expiresAt,
      });
      setFeedback({
        ok: true,
        text: `Undangan sekali pakai (24 jam) berhasil dibuat untuk ${res.data.email}.`,
      });
      router.refresh();
    });
  };

  const handleRevoke = (id: string, targetEmail: string) => {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminRevokeInvitationAction(id);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({
        ok: true,
        text: `Undangan untuk ${targetEmail} telah dibatalkan.`,
      });
      router.refresh();
    });
  };

  const handleCopy = async () => {
    if (!createdInvite) return;
    try {
      await navigator.clipboard.writeText(createdInvite.inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <UserPlus className="h-5 w-5 text-primary" aria-hidden="true" />
          <span>Undangan Admin Baru (Sekali Pakai · Berlaku 24 Jam)</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ToastBanner
          ok={feedback?.ok ?? false}
          message={feedback?.text ?? null}
        />

        {currentAal !== "aal2" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Anda wajib mengaktifkan dan memverifikasi MFA (AAL2) sebelum
                dapat membuat atau membatalkan undangan admin.
              </span>
            </div>
            <Button asChild size="sm" variant="primary">
              <Link href={securityHref}>Buka Keamanan & MFA</Link>
            </Button>
          </div>
        ) : (
          <form
            onSubmit={handleCreate}
            className="flex flex-wrap items-center gap-2"
          >
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email calon pengelola (terikat ke undangan)"
              aria-label="Email calon admin"
              className="max-w-sm"
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isPending}
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>Buat Tautan Undangan</span>
            </Button>
          </form>
        )}

        {createdInvite ? (
          <div className="space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-50/70 p-4 text-xs text-emerald-950">
            <p className="font-semibold">
              Tautan Undangan untuk {createdInvite.email} (Hanya tampil sekali ·
              kedaluwarsa {formatOrderDateTime(createdInvite.expiresAt)}):
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="flex-1 overflow-x-auto rounded-lg border border-emerald-600/25 bg-white px-3 py-2 font-mono text-xs break-all text-slate-900">
                {createdInvite.inviteUrl}
              </code>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCopy}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Salin Tautan</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : null}

        {invitations.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead className="border-b border-border bg-muted/40 uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5">Email Undangan</th>
                  <th className="px-3 py-2.5">Dibuat</th>
                  <th className="px-3 py-2.5">Kedaluwarsa</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invitations.map((inv) => {
                  const st = resolveInvitationStatus(inv);
                  const isActive = st.label === "Aktif";
                  return (
                    <tr key={inv.id}>
                      <td className="px-3 py-2.5 font-medium text-foreground">
                        {inv.email}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {formatOrderDateTime(inv.created_at)}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {formatOrderDateTime(inv.expires_at)}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {isActive && currentAal === "aal2" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => handleRevoke(inv.id, inv.email)}
                          >
                            <XCircle
                              className="h-3.5 w-3.5 text-destructive"
                              aria-hidden="true"
                            />
                            <span>Batalkan</span>
                          </Button>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
