"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FormSection } from "@/components/admin/form-section";
import { ToastBanner } from "@/components/admin/status-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatOrderDateTime } from "@/features/orders/utils";
import { adminAdjustStockAction } from "../actions";
import type { StockMovementRow } from "../types";

export function StockAdjustPanel({
  productId,
  isForSale,
  isForRent,
  stockSale,
  stockAvailable,
  stockTotal,
  movements,
}: {
  productId: string;
  isForSale: boolean;
  isForRent: boolean;
  stockSale: number;
  stockAvailable: number;
  stockTotal: number;
  movements: StockMovementRow[];
}) {
  const router = useRouter();
  const [kind, setKind] = useState<"sale" | "rental">(
    isForSale ? "sale" : "rental"
  );
  const [delta, setDelta] = useState<number>(1);
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await adminAdjustStockAction({
        productId,
        kind,
        delta: Number(delta),
        reason,
      });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setReason("");
      setFeedback({ ok: true, text: res.message ?? "Stok disesuaikan." });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <ToastBanner ok={feedback?.ok ?? false} message={feedback?.text ?? null} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="text-xs text-muted-foreground">Stok Jual (B2C)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {isForSale ? `${stockSale} unit` : "Tidak dijual"}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="text-xs text-muted-foreground">
            Stok Sewa Tersedia / Total (B2B)
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {isForRent ? `${stockAvailable} / ${stockTotal} unit` : "Tidak disewa"}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <FormSection
          title="Sesuaikan Stok"
          description="Gunakan angka positif (+) untuk menambah stok atau negatif (-) untuk mengurangi stok."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="stk-kind">Jenis Stok</Label>
              <select
                id="stk-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as "sale" | "rental")}
                className="flex h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm"
              >
                {isForSale ? <option value="sale">Stok Jual (B2C)</option> : null}
                {isForRent ? (
                  <option value="rental">Stok Sewa Tersedia (B2B)</option>
                ) : null}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stk-delta">Perubahan (Delta)</Label>
              <Input
                id="stk-delta"
                type="number"
                value={delta}
                onChange={(e) => setDelta(Number(e.target.value))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stk-reason">Alasan Wajib</Label>
              <Input
                id="stk-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Mis. Restok gudang batch Mei"
                required
                minLength={3}
              />
            </div>
          </div>

          <Button type="submit" variant="primary" size="md" isLoading={isPending}>
            Simpan Penyesuaian Stok
          </Button>
        </FormSection>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase text-muted-foreground">
              <th className="px-4 py-3">Waktu</th>
              <th className="px-4 py-3">Jenis</th>
              <th className="px-4 py-3">Delta</th>
              <th className="px-4 py-3">Alasan</th>
              <th className="px-4 py-3">Oleh</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {movements.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-muted-foreground"
                >
                  Belum ada riwayat penyesuaian stok manual.
                </td>
              </tr>
            ) : (
              movements.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {formatOrderDateTime(m.createdAt)}
                  </td>
                  <td className="px-4 py-3 uppercase text-xs font-semibold">
                    {m.kind === "sale" ? "Jual" : "Sewa"}
                  </td>
                  <td
                    className={`px-4 py-3 font-mono font-bold tabular-nums ${
                      m.delta > 0 ? "text-emerald-600" : "text-destructive"
                    }`}
                  >
                    {m.delta > 0 ? `+${m.delta}` : m.delta}
                  </td>
                  <td className="px-4 py-3">{m.reason}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {m.actorName}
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
