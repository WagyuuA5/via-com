"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  adminAnonymizeUserAction,
  adminExportUserDataAction,
  adminHandlePrivacyRequestAction,
} from "../actions-9c";
import { adminFinalizeAuthAnonymizationAction } from "../actions-10b";
import { formatOrderDateTime } from "@/features/orders/utils";

interface PrivacyRow {
  id: string;
  user_id: string;
  type: string;
  status: string;
  note: string | null;
  created_at: string;
  profiles?: {
    full_name?: string | null;
    company_name?: string | null;
    anonymized_at?: string | null;
  } | null;
}

export function PrivacyClient({ rows }: { rows: PrivacyRow[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [dryRunResult, setDryRunResult] = useState<{
    requestId: string;
    expectedPhrase: string;
    counts: Record<string, number>;
  } | null>(null);
  const [confirmPhrase, setConfirmPhrase] = useState("");

  function handleStatus(id: string, status: "in_review" | "done" | "rejected") {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminHandlePrivacyRequestAction({ id, status });
      if (!res.ok) {
        setFeedback({ type: "err", msg: res.error });
        return;
      }
      setFeedback({ type: "ok", msg: `Status permintaan diubah ke ${res.data.status}.` });
      router.refresh();
    });
  }

  function handleExport(requestId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminExportUserDataAction(requestId);
      if (!res.ok) {
        setFeedback({ type: "err", msg: res.error });
        return;
      }
      const blob = new Blob([res.data.json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.data.filename;
      a.click();
      URL.revokeObjectURL(url);
      setFeedback({ type: "ok", msg: `Berhasil mengunduh ${res.data.filename}.` });
    });
  }

  function handleDryRun(requestId: string) {
    setFeedback(null);
    setConfirmPhrase("");
    startTransition(async () => {
      const res = await adminAnonymizeUserAction({
        requestId,
        confirmPhrase: "",
        dryRun: true,
      });
      if (!res.ok) {
        setFeedback({ type: "err", msg: res.error });
        return;
      }
      setDryRunResult({
        requestId,
        expectedPhrase: String(res.data.expected_phrase ?? ""),
        counts: (res.data.counts ?? {}) as Record<string, number>,
      });
    });
  }

  function handleExecuteAnonymize(requestId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminAnonymizeUserAction({
        requestId,
        confirmPhrase,
        dryRun: false,
      });
      if (!res.ok) {
        setFeedback({ type: "err", msg: res.error });
        return;
      }
      setDryRunResult(null);
      setConfirmPhrase("");
      setFeedback({
        type: "ok",
        msg: "Anonimisasi PII berhasil dijalankan dan tercatat di log audit.",
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {dryRunResult && (
        <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50/80 p-4 text-sm">
          <p className="font-semibold text-amber-900">
            Pratinjau Dry-Run Anonimisasi (Tidak Dapat Dibatalkan)
          </p>
          <pre className="overflow-x-auto rounded bg-white/80 p-2 text-xs">
            {JSON.stringify(dryRunResult.counts, null, 2)}
          </pre>
          <p className="text-xs text-amber-900">
            Ketik frasa konfirmasi persis:{" "}
            <strong className="font-mono">{dryRunResult.expectedPhrase}</strong>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={confirmPhrase}
              onChange={(e) => setConfirmPhrase(e.target.value)}
              placeholder={dryRunResult.expectedPhrase}
              className="max-w-xs bg-white"
            />
            <Button
              size="sm"
              variant="outline" className="border-destructive text-destructive hover:bg-destructive/10"
              disabled={isPending || confirmPhrase.trim() !== dryRunResult.expectedPhrase}
              onClick={() => handleExecuteAnonymize(dryRunResult.requestId)}
            >
              Jalankan Anonimisasi Nyata
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setDryRunResult(null)}
            >
              Batal
            </Button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Pengguna</th>
              <th className="px-4 py-3">Tipe</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Catatan</th>
              <th className="px-4 py-3">Diajukan</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  Belum ada permintaan privasi.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{r.profiles?.full_name ?? r.user_id.slice(0, 8)}</p>
                    <p className="font-mono text-xs text-muted-foreground">{r.user_id.slice(0, 8)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={r.type === "delete" ? "destructive" : "secondary"}>
                      {r.type === "delete" ? "Hapus / Anonimisasi" : "Ekspor Data"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline">{r.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{r.note ?? "-"}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {formatOrderDateTime(r.created_at)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {r.status === "open" && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => handleStatus(r.id, "in_review")}
                          >
                            Tinjau
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => handleStatus(r.id, "rejected")}
                          >
                            Tolak
                          </Button>
                        </>
                      )}
                      {r.status === "in_review" && r.type === "export" && (
                        <Button
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleExport(r.id)}
                        >
                          Unduh JSON
                        </Button>
                      )}
                      {r.status === "in_review" && r.type === "delete" && (
                        <Button
                          size="sm"
                          variant="outline" className="border-destructive text-destructive hover:bg-destructive/10"
                          disabled={isPending}
                          onClick={() => handleDryRun(r.id)}
                        >
                          Dry-Run Anonimisasi
                        </Button>
                      )}
                      {r.type === "delete" &&
                        (r.status === "in_review" || r.status === "done") &&
                        Boolean(r.profiles?.anonymized_at) && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-destructive text-destructive hover:bg-destructive/10"
                            disabled={isPending}
                            onClick={() => {
                              if (
                                !window.confirm(
                                  "Selesaikan anonimisasi akun di auth.users (ganti email ke deleted+@invalid.local, cabut sesi & ban login)?"
                                )
                              ) {
                                return;
                              }
                              setFeedback(null);
                              startTransition(async () => {
                                const res =
                                  await adminFinalizeAuthAnonymizationAction(
                                    r.user_id
                                  );
                                if (!res.ok) {
                                  setFeedback({ type: "err", msg: res.error });
                                  return;
                                }
                                setFeedback({
                                  type: "ok",
                                  msg: res.data.alreadyFinalized
                                    ? `Akun auth sudah terfinalisasi (${res.data.email}).`
                                    : `Anonimisasi akun auth selesai (${res.data.email}).`,
                                });
                                router.refresh();
                              });
                            }}
                          >
                            Selesaikan anonimisasi akun
                          </Button>
                        )}
                      {r.status === "in_review" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => handleStatus(r.id, "done")}
                        >
                          Tandai Selesai
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
