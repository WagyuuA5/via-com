"use client";

import { useAdminPath } from "@/components/admin/admin-surface-context";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CheckCircle2, AlertTriangle, XCircle, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  adminPurgeDemoDataAction,
  type DemoPurgeResult,
} from "../actions-10b";
import type { PrelaunchStatusData } from "../queries-10b";

export function PrelaunchClient({ initial }: { initial: PrelaunchStatusData }) {
  const toAdmin = useAdminPath();
  const [dryRunResult, setDryRunResult] = useState<DemoPurgeResult | null>(null);
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const blockCount = initial.checks.filter((c) => c.status === "block").length;
  const warnCount = initial.checks.filter((c) => c.status === "warn").length;
  const okCount = initial.checks.filter((c) => c.status === "ok").length;

  const handleDryRun = () => {
    setNotice(null);
    startTransition(async () => {
      const res = await adminPurgeDemoDataAction(true, "");
      if (!res.ok) {
        setNotice(res.error);
        return;
      }
      setDryRunResult(res.data);
    });
  };

  const handleRealPurge = () => {
    setNotice(null);
    startTransition(async () => {
      const res = await adminPurgeDemoDataAction(false, confirmPhrase);
      if (!res.ok) {
        setNotice(res.error);
        return;
      }
      setDryRunResult(res.data);
      setConfirmPhrase("");
      setNotice(
        "Pembersihan data demo selesai dijalankan dan dicatat di log audit."
      );
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase">Siap (OK)</p>
            <p className="text-2xl font-bold text-success-foreground">{okCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase">Peringatan</p>
            <p className="text-2xl font-bold text-warning-foreground">{warnCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase">Pemblokir</p>
            <p className="text-2xl font-bold text-destructive">{blockCount}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daftar Pemeriksaan Kesiapan Launch</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border p-0">
          {initial.checks.map((item) => (
            <div
              key={item.key}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                {item.status === "ok" ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : item.status === "warn" ? (
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
                ) : (
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
                )}
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {item.label}
                  </p>
                  <p className="text-xs text-muted-foreground">{item.detail}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  variant={
                    item.status === "ok"
                      ? "success"
                      : item.status === "warn"
                        ? "warning"
                        : "destructive"
                  }
                >
                  {item.status === "ok"
                    ? "OK"
                    : item.status === "warn"
                      ? "Peringatan"
                      : "Blokir"}
                </Badge>
                {item.status !== "ok" && item.fix_path !== toAdmin("/peluncuran") ? (
                  <Button size="sm" variant="outline" asChild>
                    <Link href={item.fix_path}>Perbaiki</Link>
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pembersihan Data Demo (Wajib MFA AAL2)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p className="text-muted-foreground">
            Data demo terdeteksi saat ini: <strong>{initial.demo_counts.products}</strong>{" "}
            produk, <strong>{initial.demo_counts.posts}</strong> artikel blog,{" "}
            <strong>{initial.demo_counts.warranties}</strong> garansi. Baris yang
            tidak direferensikan transaksi akan dihapus permanen; baris yang
            sudah tertaut transaksi hanya dinonaktifkan.
          </p>

          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={handleDryRun}
          >
            Hitung Dampak (Dry-Run)
          </Button>

          {dryRunResult ? (
            <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2 text-xs">
              <p className="font-semibold text-foreground">
                {dryRunResult.dry_run
                  ? "Hasil Simulasi (Dry-Run — tidak ada data diubah):"
                  : "Hasil Eksekusi Pembersihan:"}
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Produk demo dihapus: {dryRunResult.products_deleted}</li>
                <li>Produk demo dinonaktifkan (terkait transaksi): {dryRunResult.products_deactivated}</li>
                <li>Artikel blog demo dihapus: {dryRunResult.posts_deleted}</li>
                <li>Garansi demo dihapus: {dryRunResult.warranties_deleted}</li>
                <li>Garansi demo di-void (terkait servis): {dryRunResult.warranties_voided}</li>
              </ul>
            </div>
          ) : null}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center pt-2">
            <Input
              placeholder='Ketik "HAPUS DATA DEMO" untuk konfirmasi'
              value={confirmPhrase}
              onChange={(e) => setConfirmPhrase(e.target.value)}
              className="sm:max-w-sm"
            />
            <Button
              type="button"
              variant="outline"
              className="border-destructive text-destructive hover:bg-destructive/10"
              disabled={isPending || confirmPhrase.trim() !== "HAPUS DATA DEMO"}
              onClick={handleRealPurge}
            >
              <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Bersihkan Data Demo
            </Button>
          </div>

          {notice ? (
            <p role="status" className="text-sm font-medium text-primary">
              {notice}
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
