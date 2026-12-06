"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { FormSection } from "@/components/admin/form-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  AppSettingKey,
  AppSettingRow,
  BankAccountConfig,
  CommerceSettings,
  DeliveryScheduleSetting,
} from "@/features/admin/types";

const DAY_LABELS: { iso: number; label: string }[] = [
  { iso: 1, label: "Senin" },
  { iso: 2, label: "Selasa" },
  { iso: 3, label: "Rabu" },
  { iso: 4, label: "Kamis" },
  { iso: 5, label: "Jumat" },
  { iso: 6, label: "Sabtu" },
  { iso: 7, label: "Minggu" },
];

type Props = {
  settings: Record<AppSettingKey, AppSettingRow | null>;
  isPending: boolean;
  onSave: (key: AppSettingKey, value: unknown) => void;
};

export function Settings9bSections({ settings, isPending, onSave }: Props) {
  const schedRaw = (settings.delivery_schedule?.value ??
    {}) as Partial<DeliveryScheduleSetting>;
  const [serviceDays, setServiceDays] = useState<number[]>(
    Array.isArray(schedRaw.service_days) && schedRaw.service_days.length > 0
      ? schedRaw.service_days
      : [1, 2, 3, 4, 5, 6]
  );
  const [maxAdvanceDays, setMaxAdvanceDays] = useState<number>(
    typeof schedRaw.max_advance_days === "number"
      ? schedRaw.max_advance_days
      : 30
  );
  const [holidaysText, setHolidaysText] = useState<string>(
    Array.isArray(schedRaw.holidays) ? schedRaw.holidays.join("\n") : ""
  );
  const [windows, setWindows] = useState(
    Array.isArray(schedRaw.windows) && schedRaw.windows.length > 0
      ? schedRaw.windows
      : [
          {
            key: "pagi",
            label: "Pagi (09.00–12.00 WIB)",
            start: "09:00",
            end: "12:00",
          },
          {
            key: "siang",
            label: "Siang (12.00–15.00 WIB)",
            start: "12:00",
            end: "15:00",
          },
          {
            key: "sore",
            label: "Sore (15.00–18.00 WIB)",
            start: "15:00",
            end: "18:00",
          },
        ]
  );

  const [validityDays, setValidityDays] = useState<number>(
    Number(settings.rfq_quote_validity_days?.value) || 14
  );

  const commRaw = (settings.commerce_settings?.value ??
    {}) as Partial<CommerceSettings>;
  const [bankAccounts, setBankAccounts] = useState<BankAccountConfig[]>(
    Array.isArray(commRaw.bank_accounts) ? commRaw.bank_accounts : []
  );
  const [sellerLegalName, setSellerLegalName] = useState(
    commRaw.invoice_seller?.legalName ?? ""
  );
  const [sellerNpwp, setSellerNpwp] = useState(
    commRaw.invoice_seller?.npwp ?? ""
  );
  const [sellerAddress, setSellerAddress] = useState(
    commRaw.invoice_seller?.address ?? ""
  );
  const [sellerEmail, setSellerEmail] = useState(
    commRaw.invoice_seller?.email ?? ""
  );
  const [sellerPhone, setSellerPhone] = useState(
    commRaw.invoice_seller?.phone ?? ""
  );
  const [taxMode, setTaxMode] = useState<"null" | "true" | "false">(
    commRaw.prices_include_tax === true
      ? "true"
      : commRaw.prices_include_tax === false
        ? "false"
        : "null"
  );
  const [returnPolicy, setReturnPolicy] = useState(
    commRaw.return_policy_summary ?? ""
  );

  function toggleDay(iso: number) {
    setServiceDays((prev) =>
      prev.includes(iso)
        ? prev.filter((d) => d !== iso)
        : [...prev, iso].sort((a, b) => a - b)
    );
  }

  function handleSaveSchedule() {
    const holidays = holidaysText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    onSave("delivery_schedule", {
      service_days: serviceDays,
      windows,
      max_advance_days: Number(maxAdvanceDays) || 30,
      holidays,
    });
  }

  function handleSaveCommerce() {
    onSave("commerce_settings", {
      bank_accounts: bankAccounts.filter(
        (b) => b.bank.trim() && b.number.trim() && b.holder.trim()
      ),
      invoice_seller: {
        legalName: sellerLegalName.trim() || undefined,
        npwp: sellerNpwp.trim() || null,
        address: sellerAddress.trim() || undefined,
        email: sellerEmail.trim() || undefined,
        phone: sellerPhone.trim() || undefined,
      },
      prices_include_tax:
        taxMode === "true" ? true : taxMode === "false" ? false : null,
      return_policy_summary: returnPolicy.trim(),
    });
  }

  const bankMissing = bankAccounts.filter((b) => b.is_active).length === 0;
  const sellerMissing = !sellerLegalName.trim() || !sellerAddress.trim();

  return (
    <div className="space-y-6">
      {/* Pengantaran & Jadwal */}
      <FormSection
        title="Pengantaran dan Jadwal Layanan"
        description="Sumber tunggal hari operasional, slot waktu, dan tanggal libur untuk set_delivery_preference (pelanggan) dan admin_confirm_delivery."
      >
        <div className="space-y-3">
          <Label>Hari Layanan Pengantaran</Label>
          <div className="flex flex-wrap gap-2">
            {DAY_LABELS.map((d) => {
              const checked = serviceDays.includes(d.iso);
              return (
                <label
                  key={d.iso}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium ${
                    checked
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleDay(d.iso)}
                    className="h-3.5 w-3.5"
                  />
                  <span>{d.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="set-max-adv">Batas Pemesanan Jadwal (Hari)</Label>
            <Input
              id="set-max-adv"
              type="number"
              min={1}
              max={90}
              value={maxAdvanceDays}
              onChange={(e) => setMaxAdvanceDays(Number(e.target.value))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-holidays">
              Hari Libur Khusus (YYYY-MM-DD, pisahkan baris)
            </Label>
            <Textarea
              id="set-holidays"
              rows={2}
              placeholder="2026-12-25"
              value={holidaysText}
              onChange={(e) => setHolidaysText(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Jendela Waktu Pengantaran</Label>
          <div className="space-y-2">
            {windows.map((w, idx) => (
              <div
                key={w.key}
                className="grid grid-cols-1 gap-2 rounded-xl border border-border p-3 sm:grid-cols-4"
              >
                <Input
                  value={w.key}
                  disabled
                  aria-label="Kunci slot"
                  className="bg-muted/40 font-mono text-xs"
                />
                <Input
                  value={w.label}
                  aria-label="Label slot"
                  onChange={(e) =>
                    setWindows((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, label: e.target.value } : item
                      )
                    )
                  }
                />
                <Input
                  value={w.start}
                  aria-label="Jam mulai"
                  onChange={(e) =>
                    setWindows((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, start: e.target.value } : item
                      )
                    )
                  }
                />
                <Input
                  value={w.end}
                  aria-label="Jam selesai"
                  onChange={(e) =>
                    setWindows((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, end: e.target.value } : item
                      )
                    )
                  }
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-4 pt-2">
          <Button
            type="button"
            variant="primary"
            size="md"
            isLoading={isPending}
            onClick={handleSaveSchedule}
          >
            Simpan Jadwal Pengantaran
          </Button>
          <div className="flex items-end gap-2">
            <div className="space-y-1">
              <Label htmlFor="set-rfq-val">
                Masa Berlaku Bawaan Penawaran RFQ (Hari)
              </Label>
              <Input
                id="set-rfq-val"
                type="number"
                min={1}
                max={90}
                value={validityDays}
                onChange={(e) => setValidityDays(Number(e.target.value))}
                className="w-32"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="md"
              isLoading={isPending}
              onClick={() =>
                onSave("rfq_quote_validity_days", Number(validityDays) || 14)
              }
            >
              Simpan Masa Berlaku RFQ
            </Button>
          </div>
        </div>
      </FormSection>

      {/* Pembayaran & Invoice */}
      <FormSection
        title="Pembayaran dan Invoice (Non-Publik)"
        description="Rekening bank transfer hanya diberikan ke pemilik pesanan pending via RPC get_payment_instructions. Data penjual invoice diberikan ke user login via get_commerce_public."
      >
        <div className="flex flex-wrap gap-2">
          <Badge variant={bankMissing ? "warning" : "success"}>
            Rekening Bank: {bankMissing ? "Belum diisi (fallback site-config)" : "Terisi"}
          </Badge>
          <Badge variant={sellerMissing ? "warning" : "success"}>
            Penjual Invoice: {sellerMissing ? "Belum diisi (fallback site-config)" : "Terisi"}
          </Badge>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Daftar Rekening Bank Transfer</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setBankAccounts((prev) => [
                  ...prev,
                  { bank: "", number: "", holder: "", is_active: true },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah Rekening</span>
            </Button>
          </div>

          {bankAccounts.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Belum ada rekening di database. Halaman bayar memakai cadangan dari{" "}
              <code>site-config.ts</code>.
            </p>
          ) : (
            <div className="space-y-2">
              {bankAccounts.map((acc, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-border p-3 sm:grid-cols-12"
                >
                  <Input
                    placeholder="Nama Bank (mis. BCA)"
                    value={acc.bank}
                    onChange={(e) =>
                      setBankAccounts((prev) =>
                        prev.map((a, i) =>
                          i === idx ? { ...a, bank: e.target.value } : a
                        )
                      )
                    }
                    className="sm:col-span-3"
                  />
                  <Input
                    placeholder="Nomor Rekening"
                    value={acc.number}
                    onChange={(e) =>
                      setBankAccounts((prev) =>
                        prev.map((a, i) =>
                          i === idx ? { ...a, number: e.target.value } : a
                        )
                      )
                    }
                    className="sm:col-span-3"
                  />
                  <Input
                    placeholder="Atas Nama"
                    value={acc.holder}
                    onChange={(e) =>
                      setBankAccounts((prev) =>
                        prev.map((a, i) =>
                          i === idx ? { ...a, holder: e.target.value } : a
                        )
                      )
                    }
                    className="sm:col-span-4"
                  />
                  <div className="flex items-center justify-between gap-2 sm:col-span-2">
                    <label className="flex items-center gap-1 text-xs">
                      <input
                        type="checkbox"
                        checked={acc.is_active}
                        onChange={(e) =>
                          setBankAccounts((prev) =>
                            prev.map((a, i) =>
                              i === idx
                                ? { ...a, is_active: e.target.checked }
                                : a
                            )
                          )
                        }
                      />
                      <span>Aktif</span>
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setBankAccounts((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="comm-legal">Nama Penjual (Invoice / Penawaran)</Label>
            <Input
              id="comm-legal"
              placeholder="PT V-com Solusi Teknologi"
              value={sellerLegalName}
              onChange={(e) => setSellerLegalName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="comm-npwp">NPWP (Opsional)</Label>
            <Input
              id="comm-npwp"
              placeholder="00.000.000.0-000.000"
              value={sellerNpwp}
              onChange={(e) => setSellerNpwp(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="comm-addr">Alamat Penjual</Label>
            <Input
              id="comm-addr"
              value={sellerAddress}
              onChange={(e) => setSellerAddress(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="comm-email">Email Penjual</Label>
            <Input
              id="comm-email"
              value={sellerEmail}
              onChange={(e) => setSellerEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="comm-phone">Telepon Penjual</Label>
            <Input
              id="comm-phone"
              value={sellerPhone}
              onChange={(e) => setSellerPhone(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="comm-tax">Status PPN Harga</Label>
            <select
              id="comm-tax"
              value={taxMode}
              onChange={(e) =>
                setTaxMode(e.target.value as "null" | "true" | "false")
              }
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value="null">Belum ditentukan (tidak menampilkan klaim PPN)</option>
              <option value="true">Harga sudah termasuk PPN</option>
              <option value="false">Harga belum termasuk PPN</option>
            </select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="comm-ret">Ringkasan Kebijakan Retur</Label>
            <Textarea
              id="comm-ret"
              rows={2}
              value={returnPolicy}
              onChange={(e) => setReturnPolicy(e.target.value)}
            />
          </div>
        </div>

        <Button
          type="button"
          variant="primary"
          size="md"
          isLoading={isPending}
          onClick={handleSaveCommerce}
        >
          Simpan Pengaturan Pembayaran & Invoice
        </Button>
      </FormSection>
    </div>
  );
}
