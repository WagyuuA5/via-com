"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { CheckCircle2, Download, ShieldAlert, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatOrderDateTime } from "@/features/orders/utils";
import { createPrivacyRequestAction } from "../actions";
import { getPrivacyStatusMeta } from "../schemas";
import type { PrivacyRequestRow, PrivacyRequestType } from "../types";

export function PrivacyRequestsView({
  requests,
}: {
  requests: PrivacyRequestRow[];
}) {
  const router = useRouter();
  const locale = useLocale() === "en" ? "en" : "id";
  const [reqType, setReqType] = useState<PrivacyRequestType>("export");
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createPrivacyRequestAction({
        type: reqType,
        note: note.trim() || undefined,
      });
      setFeedback({
        ok: res.success,
        text: res.message ?? "Permintaan diproses.",
      });
      if (res.success) {
        setNote("");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <Card className="border-amber-300/70 bg-amber-50/40 dark:border-amber-900 dark:bg-amber-950/20">
        <CardContent className="flex items-start gap-3 p-5 text-xs sm:text-sm text-foreground/90">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            Selaras dengan UU Pelindungan Data Pribadi (UU PDP) dan praktik
            privasi modern, Anda berhak mengajukan salinan (ekspor) atau
            penghapusan data pribadi Anda. Permintaan ditinjau secara manual
            oleh tim kami. Data transaksi, faktur, atau catatan garansi tertentu
            dapat tetap wajib disimpan sesuai ketentuan hukum dan perpajakan
            yang berlaku.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base sm:text-lg">
            Ajukan Permintaan Data Pribadi
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={reqType === "export"}
                onClick={() => setReqType("export")}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                  reqType === "export"
                    ? "border-primary bg-primary/10"
                    : "border-border bg-surface hover:bg-muted/40"
                }`}
              >
                <Download
                  className="mt-0.5 h-5 w-5 text-primary shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Ekspor Data Pribadi
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Minta salinan ringkasan data akun, alamat, pesanan, RFQ, dan
                    tiket servis Anda.
                  </p>
                </div>
              </button>

              <button
                type="button"
                aria-pressed={reqType === "delete"}
                onClick={() => setReqType("delete")}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                  reqType === "delete"
                    ? "border-primary bg-primary/10"
                    : "border-border bg-surface hover:bg-muted/40"
                }`}
              >
                <Trash2
                  className="mt-0.5 h-5 w-5 text-destructive shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Penghapusan Data / Akun
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Ajukan peninjauan penghapusan akun & data pribadi Anda oleh
                    tim Via Computama.
                  </p>
                </div>
              </button>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="priv-note">Catatan Tambahan (Opsional)</Label>
              <Textarea
                id="priv-note"
                rows={3}
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Sertakan keterangan tambahan bila diperlukan..."
              />
            </div>

            {feedback ? (
              <p
                role={feedback.ok ? "status" : "alert"}
                className={`flex items-center gap-1.5 text-xs font-medium ${
                  feedback.ok
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-destructive"
                }`}
              >
                {feedback.ok ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : null}
                <span>{feedback.text}</span>
              </p>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isPending}
              disabled={isPending}
            >
              Kirim Permintaan
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base sm:text-lg">
            Riwayat Permintaan Privasi
          </CardTitle>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada permintaan ekspor atau penghapusan data yang diajukan.
            </p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {requests.map((req) => {
                const meta = getPrivacyStatusMeta(req.status);
                return (
                  <li
                    key={req.id}
                    className="flex flex-wrap items-start justify-between gap-3 py-3.5"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold text-foreground">
                        {req.type === "export"
                          ? "Permintaan Ekspor Data"
                          : "Permintaan Penghapusan Data"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Diajukan: {formatOrderDateTime(req.createdAt)}
                      </p>
                      {req.note ? (
                        <p className="text-xs text-muted-foreground">
                          Catatan: {req.note}
                        </p>
                      ) : null}
                    </div>
                    <Badge variant={meta.variant}>
                      {locale === "en" ? meta.labelEn : meta.labelId}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
