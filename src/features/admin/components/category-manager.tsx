"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { FormSection } from "@/components/admin/form-section";
import { StatusBadge, ToastBanner } from "@/components/admin/status-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  adminDeleteCategoryAction,
  adminUpsertCategoryAction,
} from "../actions";
import { slugifyText } from "../schemas";
import type { AdminCategoryRow } from "../types";

export function CategoryManager({
  categories,
}: {
  categories: AdminCategoryRow[];
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [slug, setSlug] = useState("");
  const [parentId, setParentId] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<AdminCategoryRow | null>(
    null
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  function resetForm() {
    setEditingId(null);
    setName("");
    setNameEn("");
    setSlug("");
    setParentId("");
    setSortOrder(0);
    setIsActive(true);
  }

  function startEdit(cat: AdminCategoryRow) {
    setEditingId(cat.id);
    setName(cat.name);
    setNameEn(cat.nameEn ?? "");
    setSlug(cat.slug);
    setParentId(cat.parentId ?? "");
    setSortOrder(cat.sortOrder);
    setIsActive(cat.isActive);
    setFeedback(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await adminUpsertCategoryAction({
        id: editingId,
        name,
        nameEn,
        slug,
        parentId: parentId || null,
        sortOrder: Number(sortOrder) || 0,
        isActive,
      });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: res.message ?? "Kategori disimpan." });
      resetForm();
      router.refresh();
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await adminDeleteCategoryAction(deleteTarget.id);
      setDeleteTarget(null);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: res.message ?? "Kategori dihapus." });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <ToastBanner ok={feedback?.ok ?? false} message={feedback?.text ?? null} />

      <form onSubmit={handleSubmit}>
        <FormSection
          title={editingId ? "Ubah Kategori" : "Tambah Kategori Baru"}
          description="Kategori yang masih memiliki produk tidak dapat dihapus, hanya dapat dinonaktifkan."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Nama Kategori</Label>
              <Input
                id="cat-name"
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!editingId) setSlug(slugifyText(val));
                }}
                required
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="cat-name-en">Nama Kategori (EN)</Label>
                <button
                  type="button"
                  onClick={() => setNameEn(name)}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Salin dari ID
                </button>
              </div>
              <Input
                id="cat-name-en"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="Opsional (cadangan: ID)"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-slug">Slug</Label>
              <Input
                id="cat-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-parent">Kategori Induk (Opsional)</Label>
              <select
                id="cat-parent"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="flex h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm"
              >
                <option value="">-- Tidak ada induk --</option>
                {categories
                  .filter((c) => c.id !== editingId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-order">Urutan Tampil</Label>
              <Input
                id="cat-order"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-input"
            />
            <span>Kategori Aktif</span>
          </label>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" size="md" isLoading={isPending}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{editingId ? "Simpan Perubahan" : "Tambah Kategori"}</span>
            </Button>
            {editingId ? (
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={resetForm}
                disabled={isPending}
              >
                Batal Ubah
              </Button>
            ) : null}
          </div>
        </FormSection>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase text-muted-foreground">
              <th className="px-4 py-3">Nama</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3">Induk</th>
              <th className="px-4 py-3">Urutan</th>
              <th className="px-4 py-3">Produk</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {categories.map((cat) => (
              <tr key={cat.id} className="hover:bg-muted/20">
                <td className="px-4 py-3 font-medium">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>{cat.name}</span>
                    {!cat.nameEn ? (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                        EN belum diisi
                      </span>
                    ) : null}
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                  {cat.slug}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {cat.parentName ?? "-"}
                </td>
                <td className="px-4 py-3 tabular-nums">{cat.sortOrder}</td>
                <td className="px-4 py-3 tabular-nums">{cat.productCount}</td>
                <td className="px-4 py-3">
                  <StatusBadge active={cat.isActive} />
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => startEdit(cat)}
                      aria-label={`Ubah ${cat.name}`}
                    >
                      <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={cat.productCount > 0}
                      onClick={() => setDeleteTarget(cat)}
                      aria-label={`Hapus ${cat.name}`}
                      title={
                        cat.productCount > 0
                          ? "Kategori masih memiliki produk"
                          : "Hapus kategori"
                      }
                    >
                      <Trash2
                        className={`h-3.5 w-3.5 ${
                          cat.productCount > 0
                            ? "text-muted-foreground/40"
                            : "text-destructive"
                        }`}
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Kategori?"
        description={`Kategori "${deleteTarget?.name ?? ""}" akan dihapus permanen.`}
        confirmLabel="Ya, Hapus"
        loading={isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
