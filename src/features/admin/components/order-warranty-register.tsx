"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { adminRegisterOrderWarrantiesAction } from "../actions-9c";
import { computeWarrantyEndDateJakarta } from "../schemas-9c";

interface Props {
  orderId: string;
  deliveredDateIso: string;
  defaultMonths: number | null;
  items: Array<{ id: string; name_snapshot: string; qty: number }>;
  existingSerials: Array<{ serial_number: string; end_date: string; status: string }>;
}

export function OrderWarrantyRegister({
  orderId,
  deliveredDateIso,
  defaultMonths,
  items,
  existingSerials,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [entries, setEntries] = useState<
    Array<{ order_item_id: string; serial_number: string; months: string }>
  >(() =>
    items.map((it) => ({
      order_item_id: it.id,
      serial_number: "",
      months: defaultMonths ? String(defaultMonths) : "",
    })),
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const validUnits = entries
      .filter((u) => u.serial_number.trim().length > 0)
      .map((u) => ({
        order_item_id: u.order_item_id,
        serial_number: u.serial_number.trim().toUpperCase(),
        months: u.months ? Number(u.months) : undefined,
      }));

    if (validUnits.length === 0) {
      setFeedback({ type: "err", msg: "Isi minimal satu nomor seri unit." });
      return;
    }

    startTransition(async () => {
      const res = await adminRegisterOrderWarrantiesAction({
        orderId,
        units: validUnits,
      });
      if (!res.ok) {
        setFeedback({ type: "err", msg: res.error });
        return;
      }
      setFeedback({
        type: "ok",
        msg: `${res.data.count} nomor seri garansi berhasil didaftarkan.`,
      });
      setEntries((prev) => prev.map((p) => ({ ...p, serial_number: "" })));
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Registrasi Garansi Unit (Pesanan Delivered)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {existingSerials.length > 0 && (
          <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-3 text-xs">
            <p className="font-semibold">Serial Sudah Terdaftar ({existingSerials.length})</p>
            <ul className="space-y-1">
              {existingSerials.map((s) => (
                <li key={s.serial_number} className="font-mono">
                  {s.serial_number} — s.d. {s.end_date} ({s.status})
                </li>
              ))}
            </ul>
          </div>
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

        <form onSubmit={handleSubmit} className="space-y-3">
          {entries.map((entry, idx) => {
            const item = items.find((i) => i.id === entry.order_item_id);
            const m = Number(entry.months);
            let previewEnd = "-";
            if (Number.isInteger(m) && m >= 1 && m <= 120) {
              try {
                previewEnd = computeWarrantyEndDateJakarta(deliveredDateIso, m);
              } catch {
                previewEnd = "-";
              }
            }
            return (
              <div
                key={`${entry.order_item_id}-${idx}`}
                className="grid grid-cols-1 gap-2 rounded-lg border border-border p-3 sm:grid-cols-12"
              >
                <div className="sm:col-span-4">
                  <p className="text-xs font-medium">{item?.name_snapshot ?? "Unit"}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Qty: {item?.qty ?? 1} | Akhir: {previewEnd}
                  </p>
                </div>
                <div className="sm:col-span-5">
                  <Input
                    placeholder="Nomor seri (5-40 alfanumerik/-)"
                    value={entry.serial_number}
                    onChange={(e) => {
                      const next = [...entries];
                      next[idx] = { ...entry, serial_number: e.target.value };
                      setEntries(next);
                    }}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Input
                    type="number"
                    min={1}
                    max={120}
                    placeholder="Bulan"
                    value={entry.months}
                    onChange={(e) => {
                      const next = [...entries];
                      next[idx] = { ...entry, months: e.target.value };
                      setEntries(next);
                    }}
                  />
                </div>
              </div>
            );
          })}
          <Button type="submit" size="sm" disabled={isPending}>
            Daftarkan Garansi Secara Atomik
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
