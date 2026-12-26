"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  adminDeleteOrphanFilesAction,
  adminListOrphanFilesAction,
  type OrphanFileRow,
} from "../actions-10b";

const BUCKETS = [
  { id: "product-images", label: "product-images (Gambar Produk)" },
  { id: "blog-images", label: "blog-images (Gambar Blog & Markdown)" },
  { id: "rfq-documents", label: "rfq-documents (Dokumen RFQ)" },
  { id: "service-photos", label: "service-photos (Foto Servis)" },
  { id: "payment-proofs", label: "payment-proofs (Bukti Pembayaran)" },
] as const;

export function OrphanFilesClient() {
  const [bucket, setBucket] = useState<string>("product-images");
  const [minAgeHours, setMinAgeHours] = useState<number>(24);
  const [files, setFiles] = useState<OrphanFileRow[]>([]);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [scanned, setScanned] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleScan = () => {
    setNotice(null);
    setSelectedPaths(new Set());
    startTransition(async () => {
      const res = await adminListOrphanFilesAction(bucket, minAgeHours);
      if (!res.ok) {
        setNotice(res.error);
        return;
      }
      setFiles(res.data);
      setScanned(true);
    });
  };

  const toggleSelect = (path: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const handleDelete = () => {
    const list = Array.from(selectedPaths);
    if (list.length === 0) return;
    if (
      !window.confirm(
        `Hapus permanen ${list.length} berkas yatim dari bucket "${bucket}"? Tindakan ini tidak dapat dibatalkan.`
      )
    ) {
      return;
    }
    setNotice(null);
    startTransition(async () => {
      const res = await adminDeleteOrphanFilesAction(bucket, list);
      if (!res.ok) {
        setNotice(res.error);
        return;
      }
      setFiles((prev) => prev.filter((f) => !selectedPaths.has(f.object_path)));
      setSelectedPaths(new Set());
      setNotice(`Berhasil menghapus ${res.data.removedCount} berkas yatim.`);
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="orphan-bucket"
              className="text-sm font-medium text-foreground"
            >
              Pilih Bucket Storage
            </label>
            <select
              id="orphan-bucket"
              value={bucket}
              onChange={(e) => {
                setBucket(e.target.value);
                setFiles([]);
                setScanned(false);
                setSelectedPaths(new Set());
              }}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            >
              {BUCKETS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full space-y-1.5 sm:w-44">
            <label
              htmlFor="orphan-age"
              className="text-sm font-medium text-foreground"
            >
              Umur Minimum (jam)
            </label>
            <input
              id="orphan-age"
              type="number"
              min={0}
              max={8760}
              value={minAgeHours}
              onChange={(e) => setMinAgeHours(Number(e.target.value) || 0)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
          </div>
          <Button
            type="button"
            variant="primary"
            disabled={isPending}
            onClick={handleScan}
          >
            <Search className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Pindai (Dry-Run)
          </Button>
        </CardContent>
      </Card>

      {bucket === "payment-proofs" ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning-subtle/60 p-4 text-sm text-warning-foreground"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <strong>Peringatan Retensi Keuangan:</strong> Berkas di{" "}
            <code>payment-proofs</code> dapat terkait dengan kewajiban audit dan
            pembukuan keuangan. Pastikan berkas benar-benar tidak tertaut ke
            pesanan mana pun sebelum menghapus secara manual.
          </div>
        </div>
      ) : null}

      {notice ? (
        <div
          role="status"
          className="rounded-xl border border-primary/30 bg-surface-subtle px-4 py-3 text-sm text-foreground"
        >
          {notice}
        </div>
      ) : null}

      {scanned ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Ditemukan <strong className="text-foreground">{files.length}</strong>{" "}
              berkas yatim pada <code>{bucket}</code> (umur &gt;= {minAgeHours}{" "}
              jam). Tidak ada penghapusan otomatis.
            </p>
            {selectedPaths.size > 0 ? (
              <Button
                type="button"
                variant="outline"
                className="border-destructive text-destructive hover:bg-destructive/10"
                size="sm"
                disabled={isPending}
                onClick={handleDelete}
              >
                <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Hapus Terpilih ({selectedPaths.size})
              </Button>
            ) : null}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="w-10 px-4 py-3">Pilih</th>
                  <th className="px-4 py-3">Path Berkas</th>
                  <th className="px-4 py-3">Ukuran</th>
                  <th className="px-4 py-3">Umur (Jam)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {files.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-muted-foreground"
                    >
                      Tidak ada berkas yatim ditemukan.
                    </td>
                  </tr>
                ) : (
                  files.map((f) => (
                    <tr key={f.object_path} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${f.object_path}`}
                          checked={selectedPaths.has(f.object_path)}
                          onChange={() => toggleSelect(f.object_path)}
                          className="h-4 w-4"
                        />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {f.object_path}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {(f.size_bytes / 1024).toFixed(1)} KB
                      </td>
                      <td className="px-4 py-3 text-xs">{f.age_hours} jam</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
