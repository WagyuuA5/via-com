"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  adminExtendWarrantyAction,
  adminSetWarrantyStatusAction,
} from "../actions-9c";

interface WarrantyRow {
  id: string;
  serial_number: string;
  start_date: string;
  end_date: string;
  status: string;
  products?: { name?: string | null } | null;
  orders?: { order_number?: string | null } | null;
  profiles?: { full_name?: string | null } | null;
}

export function WarrantiesClient({ rows }: { rows: WarrantyRow[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState<"active" | "expired" | "claimed" | "void">("void");
  const [newEndDate, setNewEndDate] = useState("");
  const [reason, setReason] = useState("");

  function submitStatus(warrantyId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminSetWarrantyStatusAction({
        warrantyId,
        status: newStatus,
        reason,
      });
      if (!res.ok) {
        setFeedback({ type: "err", msg: res.error });
        return;
      }
      setActiveId(null);
      setReason("");
      setFeedback({ type: "ok", msg: `Status garansi diubah menjadi ${res.data.status}.` });
      router.refresh();
    });
  }

  function submitExtend(warrantyId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminExtendWarrantyAction({
        warrantyId,
        newEndDate,
        reason,
      });
      if (!res.ok) {
        setFeedback({ type: "err", msg: res.error });
        return;
      }
      setActiveId(null);
      setReason("");
      setNewEndDate("");
      setFeedback({ type: "ok", msg: `Garansi diperpanjang hingga ${res.data.endDate}.` });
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

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Nomor Seri</th>
              <th className="px-4 py-3">Produk</th>
              <th className="px-4 py-3">Pesanan / Pemilik</th>
              <th className="px-4 py-3">Periode</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  Belum ada data garansi yang cocok.
                </td>
              </tr>
            ) : (
              rows.map((w) => (
                <tr key={w.id} className="align-top">
                  <td className="px-4 py-3 font-mono text-xs font-semibold">
                    {w.serial_number}
                  </td>
                  <td className="px-4 py-3">{w.products?.name ?? "-"}</td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-mono">{w.orders?.order_number ?? "-"}</p>
                    <p className="text-muted-foreground">{w.profiles?.full_name ?? "Belum tertaut"}</p>
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    {w.start_date} s.d. <strong>{w.end_date}</strong>
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        w.status === "active"
                          ? "success"
                          : w.status === "void"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {w.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setActiveId(activeId === w.id ? null : w.id);
                        setNewEndDate(w.end_date);
                        setReason("");
                      }}
                    >
                      {activeId === w.id ? "Tutup" : "Kelola"}
                    </Button>
                    {activeId === w.id && (
                      <div className="mt-3 space-y-2 rounded-lg border border-border bg-muted/30 p-3 text-left text-xs">
                        <Input
                          placeholder="Alasan perubahan (wajib, min 3 karakter)"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            className="h-8 rounded border border-input bg-background px-2 text-xs"
                            value={newStatus}
                            onChange={(e) =>
                              setNewStatus(
                                e.target.value as "active" | "expired" | "claimed" | "void",
                              )
                            }
                          >
                            <option value="active">active</option>
                            <option value="claimed">claimed</option>
                            <option value="expired">expired</option>
                            <option value="void">void</option>
                          </select>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => submitStatus(w.id)}
                          >
                            Ubah Status
                          </Button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <Input
                            type="date"
                            className="h-8 w-40 text-xs"
                            value={newEndDate}
                            onChange={(e) => setNewEndDate(e.target.value)}
                          />
                          <Button
                            size="sm"
                            disabled={isPending}
                            onClick={() => submitExtend(w.id)}
                          >
                            Perpanjang
                          </Button>
                        </div>
                      </div>
                    )}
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
