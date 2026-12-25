"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Mail, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { adminSetMessageStatusAction } from "../actions-9c";
import { formatOrderDateTime } from "@/features/orders/utils";

interface MessageRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  subject: string;
  message: string;
  status: string;
  created_at: string;
}

export function MessagesClient({ rows }: { rows: MessageRow[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  function setStatus(id: string, status: "new" | "read" | "archived" | "spam") {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminSetMessageStatusAction({ id, status });
      if (!res.ok) {
        setFeedback(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {feedback && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {feedback}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[740px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Pengirim</th>
              <th className="px-4 py-3">Subjek</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Waktu</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                  Tidak ada pesan kontak.
                </td>
              </tr>
            ) : (
              rows.map((m) => {
                const waClean = (m.phone ?? "").replace(/\D/g, "");
                const waUrl = waClean
                  ? `https://wa.me/${waClean.startsWith("0") ? `62${waClean.slice(1)}` : waClean}?text=${encodeURIComponent(
                      `Halo ${m.name}, terima kasih telah menghubungi Via Computama terkait "${m.subject}".`,
                    )}`
                  : null;
                return (
                  <tr key={m.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium">{m.name}</p>
                      <p className="text-xs text-muted-foreground">{m.email}</p>
                      {m.company && <p className="text-xs text-muted-foreground">{m.company}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{m.subject}</p>
                      {expandedId === m.id && (
                        <p className="mt-2 whitespace-pre-wrap rounded-lg bg-muted/40 p-3 text-xs">
                          {m.message}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          m.status === "new"
                            ? "warning"
                            : m.status === "spam"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {m.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {formatOrderDateTime(m.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setExpandedId(expandedId === m.id ? null : m.id)}
                        >
                          {expandedId === m.id ? "Tutup" : "Baca"}
                        </Button>
                        {m.status !== "read" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => setStatus(m.id, "read")}
                          >
                            Dibaca
                          </Button>
                        )}
                        {m.status !== "archived" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => setStatus(m.id, "archived")}
                          >
                            Arsip
                          </Button>
                        )}
                        {m.status !== "spam" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => setStatus(m.id, "spam")}
                          >
                            Spam
                          </Button>
                        )}
                        <Button asChild size="sm" variant="ghost">
                          <a href={`mailto:${m.email}?subject=Re: ${encodeURIComponent(m.subject)}`}>
                            <Mail className="h-3.5 w-3.5" />
                          </a>
                        </Button>
                        {waUrl && (
                          <Button asChild size="sm" variant="ghost">
                            <a href={waUrl} target="_blank" rel="noopener noreferrer">
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
