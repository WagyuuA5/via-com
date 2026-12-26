"use client";

import { useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { adminRetryEmailAction } from "../actions-10b";
import type { EmailOutboxRow } from "../queries-10b";

const STATUS_BADGE: Record<
  EmailOutboxRow["status"],
  "default" | "secondary" | "success" | "warning" | "destructive"
> = {
  queued: "default",
  sending: "warning",
  sent: "success",
  failed: "destructive",
  skipped: "secondary",
};

export function EmailOutboxClient({
  initialRows,
}: {
  initialRows: EmailOutboxRow[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<EmailOutboxRow | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = rows.filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (
      search.trim() &&
      !r.to_email.toLowerCase().includes(search.trim().toLowerCase()) &&
      !r.template.toLowerCase().includes(search.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const handleRetry = (id: string) => {
    setNotice(null);
    startTransition(async () => {
      const res = await adminRetryEmailAction(id);
      if (!res.ok) {
        setNotice(res.error);
        return;
      }
      setRows((prev) =>
        prev.map((row) =>
          row.id === id
            ? { ...row, status: "queued", attempts: 0, last_error: null }
            : row
        )
      );
      setNotice("Email berhasil diantrekan ulang untuk pengiriman berikutnya.");
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Status Penyedia Email</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p>
            Penyedia aktif: <strong className="text-foreground">Resend</strong>{" "}
            melalui Supabase Edge Function{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
              send-emails
            </code>{" "}
            (kunci API disimpan sebagai secret Edge Function, tidak pernah
            terekspos ke aplikasi Next.js).
          </p>
        </CardContent>
      </Card>

      {notice ? (
        <div
          role="status"
          className="rounded-xl border border-primary/30 bg-surface-subtle px-4 py-3 text-sm text-foreground"
        >
          {notice}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          placeholder="Cari penerima email atau template..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:max-w-xs"
        />
        <div className="flex flex-wrap gap-2">
          {(["all", "queued", "sending", "sent", "failed", "skipped"] as const).map(
            (st) => (
              <Button
                key={st}
                type="button"
                size="sm"
                variant={statusFilter === st ? "primary" : "outline"}
                onClick={() => setStatusFilter(st)}
              >
                {st === "all" ? "Semua" : st}
              </Button>
            )
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Waktu</th>
              <th className="px-4 py-3">Template</th>
              <th className="px-4 py-3">Penerima</th>
              <th className="px-4 py-3">Bahasa</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Percobaan</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-8 text-center text-muted-foreground"
                >
                  Belum ada catatan email pada filter ini.
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id} className="hover:bg-muted/30">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                    {new Date(row.created_at).toLocaleString("id-ID")}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{row.template}</td>
                  <td className="px-4 py-3">{row.to_email}</td>
                  <td className="px-4 py-3 uppercase text-xs">{row.locale}</td>
                  <td className="px-4 py-3">
                    <Badge variant={STATUS_BADGE[row.status]}>
                      {row.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs">{row.attempts}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setSelected(row)}
                    >
                      Detail
                    </Button>
                    {row.status === "failed" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        disabled={isPending}
                        onClick={() => handleRetry(row.id)}
                      >
                        <RefreshCw className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                        Kirim ulang
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">
              Detail Outbox: {selected.template}
            </CardTitle>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSelected(null)}
            >
              Tutup
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>
              <strong>ID:</strong> <code>{selected.id}</code>
            </p>
            <p>
              <strong>Idempotency Key:</strong>{" "}
              <code>{selected.idempotency_key}</code>
            </p>
            {selected.last_error ? (
              <p className="text-destructive">
                <strong>Galat Terakhir:</strong> {selected.last_error}
              </p>
            ) : null}
            <div>
              <p className="mb-1 font-medium">Payload (minimal tanpa rahasia):</p>
              <pre className="overflow-x-auto rounded-xl bg-muted p-3 text-xs">
                {JSON.stringify(selected.payload, null, 2)}
              </pre>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
