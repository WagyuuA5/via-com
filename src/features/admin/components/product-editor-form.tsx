"use client";

import { useAdminPath } from "@/components/admin/admin-surface-context";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  FileUp,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { FormSection } from "@/components/admin/form-section";
import { ToastBanner } from "@/components/admin/status-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  adminDeleteProductAction,
  adminDeleteProductImageAction,
  adminUploadProductImagesAction,
  adminUpsertProductAction,
} from "../actions";
import {
  slugifyText,
  SUGGESTED_SPEC_KEYS,
  validateProductImageFile,
} from "../schemas";
import type { AdminCategoryRow, AdminProductRow } from "../types";

export function ProductEditorForm({
  initialProduct,
  categories,
  hasReferences,
}: {
  initialProduct: AdminProductRow | null;
  categories: AdminCategoryRow[];
  hasReferences: boolean;
}) {
  const toAdmin = useAdminPath();
  const router = useRouter();
  const isEditing = Boolean(initialProduct);
  const [draftProductId] = useState<string>(() =>
    initialProduct?.id ?? crypto.randomUUID()
  );

  const [name, setName] = useState(initialProduct?.name ?? "");
  const [nameEn, setNameEn] = useState(initialProduct?.nameEn ?? "");
  const [slug, setSlug] = useState(initialProduct?.slug ?? "");
  const [slugChangedConfirm, setSlugChangedConfirm] = useState(false);
  const [brand, setBrand] = useState(initialProduct?.brand ?? "");
  const [categoryId, setCategoryId] = useState(
    initialProduct?.categoryId ?? ""
  );
  const [description, setDescription] = useState(
    initialProduct?.description ?? ""
  );
  const [descriptionEn, setDescriptionEn] = useState(
    initialProduct?.descriptionEn ?? ""
  );

  const [specs, setSpecs] = useState<Array<{ key: string; value: string }>>(() => {
    if (!initialProduct) {
      return [
        { key: "type", value: "" },
        { key: "cpu", value: "" },
        { key: "ram", value: "" },
        { key: "storage", value: "" },
        { key: "display", value: "" },
      ];
    }
    const entries = Object.entries(initialProduct.specs);
    return entries.length > 0
      ? entries.map(([key, value]) => ({ key, value: String(value) }))
      : [{ key: "cpu", value: "" }];
  });

  const [images, setImages] = useState<string[]>(initialProduct?.images ?? []);
  const [isForSale, setIsForSale] = useState(
    initialProduct?.isForSale ?? false
  );
  const [salePrice, setSalePrice] = useState<string>(
    initialProduct?.salePrice !== null && initialProduct?.salePrice !== undefined
      ? String(initialProduct.salePrice)
      : ""
  );
  const [stockSale, setStockSale] = useState<number>(
    initialProduct?.stockSale ?? 0
  );

  const [isForRent, setIsForRent] = useState(
    initialProduct?.isForRent ?? true
  );
  const [pricePerDay, setPricePerDay] = useState<number>(
    initialProduct?.pricePerDay ?? 0
  );
  const [pricePerMonth, setPricePerMonth] = useState<number>(
    initialProduct?.pricePerMonth ?? 0
  );
  const [minQty, setMinQty] = useState<number>(initialProduct?.minQty ?? 1);
  const [minDurationDays, setMinDurationDays] = useState<number>(
    initialProduct?.minDurationDays ?? 1
  );
  const [stockTotal, setStockTotal] = useState<number>(
    initialProduct?.stockTotal ?? 0
  );
  const [stockAvailable, setStockAvailable] = useState<number>(
    initialProduct?.stockAvailable ?? 0
  );

  const [isActive, setIsActive] = useState(initialProduct?.isActive ?? true);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  const slugWasChangedOnActive =
    isEditing &&
    initialProduct?.isActive &&
    slug.trim().toLowerCase() !== initialProduct.slug;

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    setFeedback(null);
    const picked = Array.from(e.target.files ?? []);
    if (picked.length === 0) return;

    if (images.length + picked.length > 8) {
      setFeedback({ ok: false, text: "Maksimal 8 gambar per produk." });
      return;
    }

    for (const f of picked) {
      const check = validateProductImageFile({
        name: f.name,
        size: f.size,
        type: f.type,
      });
      if (!check.valid) {
        setFeedback({ ok: false, text: check.message });
        return;
      }
    }

    const fd = new FormData();
    for (const f of picked) fd.append("files", f);

    startTransition(async () => {
      const res = await adminUploadProductImagesAction(draftProductId, fd);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setImages((prev) => [...prev, ...res.data.urls].slice(0, 8));
      e.target.value = "";
    });
  }

  function handleMoveImage(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const item = next[idx]!;
      next[idx] = next[target]!;
      next[target] = item;
      return next;
    });
  }

  function handleSetCover(idx: number) {
    if (idx === 0) return;
    setImages((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      if (item) next.unshift(item);
      return next;
    });
  }

  function handleRemoveImage(idx: number) {
    const url = images[idx];
    if (!url) return;
    startTransition(async () => {
      await adminDeleteProductImageAction(url);
      setImages((prev) => prev.filter((_, i) => i !== idx));
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (slugWasChangedOnActive && !slugChangedConfirm) {
      setFeedback({
        ok: false,
        text: "Centang konfirmasi perubahan slug karena produk sudah pernah aktif (berdampak pada URL SEO).",
      });
      return;
    }

    startTransition(async () => {
      const res = await adminUpsertProductAction({
        id: initialProduct?.id ?? null,
        name,
        nameEn,
        slug,
        brand,
        categoryId: categoryId || null,
        description,
        descriptionEn,
        specs: specs.filter((s) => s.key.trim() && s.value.trim()),
        images,
        isForSale,
        salePrice: isForSale && salePrice ? Number(salePrice) : null,
        stockSale: Number(stockSale) || 0,
        isForRent,
        pricePerDay: Number(pricePerDay) || 0,
        pricePerMonth: Number(pricePerMonth) || 0,
        minQty: Number(minQty) || 1,
        minDurationDays: Number(minDurationDays) || 1,
        stockTotal: Number(stockTotal) || 0,
        stockAvailable: Number(stockAvailable) || 0,
        isActive,
      });

      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }

      setFeedback({ ok: true, text: res.message ?? "Produk disimpan." });
      if (!isEditing) {
        router.push(toAdmin(`/produk/${res.data.id}`));
      } else {
        router.refresh();
      }
    });
  }

  function handleDeleteProduct() {
    if (!initialProduct) return;
    startTransition(async () => {
      const res = await adminDeleteProductAction(initialProduct.id);
      setShowDeleteConfirm(false);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      router.push(toAdmin("/produk"));
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <ToastBanner ok={feedback?.ok ?? false} message={feedback?.text ?? null} />

      <FormSection title="Informasi Dasar">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="prod-name">Nama Produk</Label>
            <Input
              id="prod-name"
              value={name}
              onChange={(e) => {
                const v = e.target.value;
                setName(v);
                if (!isEditing) setSlug(slugifyText(v));
              }}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prod-slug">Slug URL</Label>
            <Input
              id="prod-slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              required
            />
            {slugWasChangedOnActive ? (
              <label className="mt-1.5 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-950">
                <input
                  type="checkbox"
                  checked={slugChangedConfirm}
                  onChange={(e) => setSlugChangedConfirm(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5"
                />
                <span>
                  Saya memahami mengubah slug produk aktif akan mengubah URL
                  publik & indeks SEO.
                </span>
              </label>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prod-brand">Merek</Label>
            <Input
              id="prod-brand"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prod-cat">Kategori</Label>
            <select
              id="prod-cat"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="flex h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm"
            >
              <option value="">-- Pilih kategori --</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prod-desc">Deskripsi Produk (ID)</Label>
          <Textarea
            id="prod-desc"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-muted/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Terjemahan Bahasa Inggris (Opsional · Cadangan ke ID)
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setNameEn(name);
                setDescriptionEn(description);
              }}
            >
              Salin dari ID
            </Button>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prod-name-en">Nama Produk (EN)</Label>
            <Input
              id="prod-name-en"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="Contoh: Lenovo ThinkPad T14 Gen 4 Business Laptop"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prod-desc-en">Deskripsi Produk (EN)</Label>
            <Textarea
              id="prod-desc-en"
              rows={3}
              value={descriptionEn}
              onChange={(e) => setDescriptionEn(e.target.value)}
              placeholder="Optional English product summary..."
            />
          </div>
        </div>
      </FormSection>

      <FormSection
        title="Spesifikasi Teknis"
        description="Gunakan kunci yang disarankan (cpu, ram, storage, display, os, weight) atau tambahkan kunci kustom."
      >
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_SPEC_KEYS.map((k) => (
            <Button
              key={k}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (!specs.some((s) => s.key === k)) {
                  setSpecs((prev) => [...prev, { key: k, value: "" }]);
                }
              }}
            >
              + {k}
            </Button>
          ))}
        </div>

        <div className="space-y-2">
          {specs.map((row, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-center">
              <Input
                value={row.key}
                onChange={(e) =>
                  setSpecs((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, key: e.target.value } : item
                    )
                  )
                }
                placeholder="Kunci (mis. cpu)"
                className="col-span-4"
              />
              <Input
                value={row.value}
                onChange={(e) =>
                  setSpecs((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, value: e.target.value } : item
                    )
                  )
                }
                placeholder="Nilai (mis. Intel Core i7-1365U)"
                className="col-span-7"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="col-span-1"
                onClick={() =>
                  setSpecs((prev) => prev.filter((_, i) => i !== idx))
                }
                aria-label="Hapus baris spesifikasi"
              >
                <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setSpecs((prev) => [...prev, { key: "", value: "" }])}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tambah Baris Spesifikasi</span>
        </Button>
      </FormSection>

      <FormSection
        title="Galeri Gambar (Maks. 8 · JPG/PNG/WEBP · 5 MB)"
        description="Gambar pertama otomatis menjadi foto sampul produk."
      >
        <label
          htmlFor="prod-images-input"
          className="flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-3 text-sm font-medium hover:border-primary/50"
        >
          <FileUp className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Unggah Gambar Produk ({images.length}/8)</span>
        </label>
        <input
          id="prod-images-input"
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          onChange={handleImageUpload}
          className="sr-only"
        />

        {images.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {images.map((url, idx) => (
              <div
                key={url}
                className="rounded-xl border border-border bg-surface p-2 space-y-2"
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={`Gambar ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  {idx === 0 ? (
                    <Badge
                      variant="success"
                      className="absolute top-1.5 left-1.5 text-[10px]"
                    >
                      Sampul
                    </Badge>
                  ) : null}
                </div>
                <div className="flex items-center justify-between gap-1">
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={idx === 0}
                      onClick={() => handleMoveImage(idx, -1)}
                      aria-label="Geser kiri"
                    >
                      <ArrowUp className="h-3.5 w-3.5 -rotate-90" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={idx === images.length - 1}
                      onClick={() => handleMoveImage(idx, 1)}
                      aria-label="Geser kanan"
                    >
                      <ArrowDown className="h-3.5 w-3.5 -rotate-90" />
                    </Button>
                  </div>
                  <div className="flex gap-1">
                    {idx > 0 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleSetCover(idx)}
                        title="Jadikan sampul"
                        aria-label="Jadikan sampul"
                      >
                        <Star className="h-3.5 w-3.5 text-amber-500" />
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveImage(idx)}
                      aria-label="Hapus gambar"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </FormSection>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <FormSection title="Penjualan (B2C)">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={isForSale}
              onChange={(e) => setIsForSale(e.target.checked)}
              className="h-4 w-4 rounded border-input"
            />
            <span>Tersedia untuk Dibeli (B2C)</span>
          </label>
          {isForSale ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prod-sale-price">Harga Jual (Rp)</Label>
                <Input
                  id="prod-sale-price"
                  type="number"
                  min={1}
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  required={isForSale}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-stock-sale">Stok Jual</Label>
                <Input
                  id="prod-stock-sale"
                  type="number"
                  min={0}
                  value={stockSale}
                  onChange={(e) => setStockSale(Number(e.target.value))}
                />
              </div>
            </div>
          ) : null}
        </FormSection>

        <FormSection title="Sewa Korporat (B2B)">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={isForRent}
              onChange={(e) => setIsForRent(e.target.checked)}
              className="h-4 w-4 rounded border-input"
            />
            <span>Tersedia untuk Disewa (B2B)</span>
          </label>
          {isForRent ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="rent-day">Harga / Hari (Rp)</Label>
                <Input
                  id="rent-day"
                  type="number"
                  min={0}
                  value={pricePerDay}
                  onChange={(e) => setPricePerDay(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rent-month">Harga / Bulan (Rp)</Label>
                <Input
                  id="rent-month"
                  type="number"
                  min={0}
                  value={pricePerMonth}
                  onChange={(e) => setPricePerMonth(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rent-min-qty">Min. Unit</Label>
                <Input
                  id="rent-min-qty"
                  type="number"
                  min={1}
                  value={minQty}
                  onChange={(e) => setMinQty(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rent-min-days">Min. Durasi (Hari)</Label>
                <Input
                  id="rent-min-days"
                  type="number"
                  min={1}
                  value={minDurationDays}
                  onChange={(e) => setMinDurationDays(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rent-total">Stok Total</Label>
                <Input
                  id="rent-total"
                  type="number"
                  min={0}
                  value={stockTotal}
                  onChange={(e) => setStockTotal(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rent-avail">Stok Tersedia</Label>
                <Input
                  id="rent-avail"
                  type="number"
                  min={0}
                  max={stockTotal}
                  value={stockAvailable}
                  onChange={(e) => setStockAvailable(Number(e.target.value))}
                />
              </div>
            </div>
          ) : null}
        </FormSection>
      </div>

      <FormSection title="Status Publikasi">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded border-input"
          />
          <span>Aktif (tampil di katalog publik)</span>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Button type="submit" variant="primary" size="lg" isLoading={isPending}>
            {isEditing ? "Simpan Perubahan Produk" : "Buat Produk Baru"}
          </Button>

          {isEditing ? (
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={hasReferences || isPending}
              onClick={() => setShowDeleteConfirm(true)}
              title={
                hasReferences
                  ? "Produk sudah direferensikan pesanan/RFQ; nonaktifkan saja."
                  : "Hapus produk permanen"
              }
            >
              <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
              <span>
                {hasReferences
                  ? "Terkunci (Ada Referensi)"
                  : "Hapus Produk Permanen"}
              </span>
            </Button>
          ) : null}
        </div>
      </FormSection>

      <ConfirmDialog
        open={showDeleteConfirm}
        title="Hapus Produk Permanen?"
        description={`Produk "${name}" belum memiliki referensi pesanan/RFQ dan akan dihapus permanen.`}
        confirmLabel="Ya, Hapus Permanen"
        loading={isPending}
        onConfirm={handleDeleteProduct}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </form>
  );
}
