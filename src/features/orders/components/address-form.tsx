"use client";

import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Coordinates } from "@/features/delivery/types";
import { createAddressAction } from "../actions";
import { addressSchema } from "../schemas";
import type { DeliveryZoneOption } from "../types";

type AddressFormProps = {
  zones: DeliveryZoneOption[];
  onSaved?: (addressId: string) => void;
  onCancel?: () => void;
};

export function AddressForm({ zones, onSaved, onCancel }: AddressFormProps) {
  const [label, setLabel] = useState("Kantor");
  const [recipient, setRecipient] = useState("");
  const [phone, setPhone] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [pinCoords, setPinCoords] = useState<Coordinates | null>(null);
  const [isDefault, setIsDefault] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const cities = useMemo(
    () => Array.from(new Set(zones.map((z) => z.city))),
    [zones]
  );

  const districts = useMemo(
    () => zones.filter((z) => z.city === city),
    [zones, city]
  );

  const selectedZone = districts.find((z) => z.district === district);
  const province = selectedZone?.province ?? "DKI Jakarta";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const payload = {
      label,
      recipient,
      phone,
      street,
      city,
      district,
      province,
      postalCode,
      latitude: pinCoords?.latitude ?? null,
      longitude: pinCoords?.longitude ?? null,
      isDefault,
    };

    const parsed = addressSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrs[key]) nextErrs[key] = issue.message;
      }
      setErrors(nextErrs);
      return;
    }

    setErrors({});
    startTransition(async () => {
      const res = await createAddressAction(parsed.data);
      if (!res.success) {
        setFormError(res.message ?? "Gagal menyimpan alamat.");
        if (res.fieldErrors) setErrors(res.fieldErrors);
        return;
      }
      onSaved?.(res.addressId ?? "");
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {formError ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive-subtle/60 px-3.5 py-2.5 text-xs text-destructive"
        >
          {formError}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="addr-label">Label Alamat</Label>
          <Input
            id="addr-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Kantor / Rumah"
            aria-describedby={errors.label ? "err-addr-label" : undefined}
          />
          {errors.label ? (
            <p id="err-addr-label" className="text-xs text-destructive">
              {errors.label}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="addr-recipient">Nama Penerima</Label>
          <Input
            id="addr-recipient"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="Nama lengkap penerima"
            aria-describedby={
              errors.recipient ? "err-addr-recipient" : undefined
            }
          />
          {errors.recipient ? (
            <p id="err-addr-recipient" className="text-xs text-destructive">
              {errors.recipient}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="addr-phone">Nomor Telepon / WhatsApp</Label>
          <Input
            id="addr-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="081234567890"
            aria-describedby={errors.phone ? "err-addr-phone" : undefined}
          />
          {errors.phone ? (
            <p id="err-addr-phone" className="text-xs text-destructive">
              {errors.phone}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="addr-postal">Kode Pos</Label>
          <Input
            id="addr-postal"
            inputMode="numeric"
            maxLength={5}
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            placeholder="12190"
            aria-describedby={
              errors.postalCode ? "err-addr-postal" : undefined
            }
          />
          {errors.postalCode ? (
            <p id="err-addr-postal" className="text-xs text-destructive">
              {errors.postalCode}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="addr-city">Kota (Jabodetabek)</Label>
          <Select
            value={city}
            onValueChange={(val) => {
              setCity(val);
              setDistrict("");
            }}
          >
            <SelectTrigger id="addr-city">
              <SelectValue placeholder="Pilih kota" />
            </SelectTrigger>
            <SelectContent>
              {cities.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.city ? (
            <p className="text-xs text-destructive">{errors.city}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="addr-district">Kecamatan</Label>
          <Select
            value={district}
            onValueChange={setDistrict}
            disabled={!city}
          >
            <SelectTrigger id="addr-district">
              <SelectValue placeholder="Pilih kecamatan" />
            </SelectTrigger>
            <SelectContent>
              {districts.map((z) => (
                <SelectItem key={z.id} value={z.district}>
                  {z.district}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.district ? (
            <p className="text-xs text-destructive">{errors.district}</p>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="addr-street">Alamat Lengkap</Label>
        <Textarea
          id="addr-street"
          value={street}
          onChange={(e) => setStreet(e.target.value)}
          placeholder="Nama gedung, jalan, nomor, lantai, patokan"
          aria-describedby={errors.street ? "err-addr-street" : undefined}
        />
        {errors.street ? (
          <p id="err-addr-street" className="text-xs text-destructive">
            {errors.street}
          </p>
        ) : null}
      </div>

      {/* Opsional: ambil titik GPS perangkat (dengan izin, tanpa peta) */}
      <div className="space-y-1.5 rounded-xl border border-border bg-surface-muted/60 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-foreground">
            Koordinat Lokasi (Opsional · Tanpa Peta)
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              if (typeof navigator === "undefined" || !navigator.geolocation) return;
              navigator.geolocation.getCurrentPosition(
                (pos) => {
                  setPinCoords({
                    latitude: Number(pos.coords.latitude.toFixed(6)),
                    longitude: Number(pos.coords.longitude.toFixed(6)),
                  });
                },
                () => {
                  // Pengguna menolak izin lokasi — lanjutkan secara manual
                },
                { timeout: 8000 }
              );
            }}
          >
            Pakai lokasi saya
          </Button>
        </div>
        {pinCoords ? (
          <p className="text-xs text-muted-foreground tabular-nums">
            Titik tersimpan: {pinCoords.latitude}, {pinCoords.longitude}{" "}
            <button
              type="button"
              onClick={() => setPinCoords(null)}
              className="ml-2 font-medium text-primary hover:underline"
            >
              Hapus
            </button>
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Atau tempel tautan Google Maps pada kolom Alamat Lengkap di atas agar admin mudah mengecek ongkir.
          </p>
        )}
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          checked={isDefault}
          onChange={(e) => setIsDefault(e.target.checked)}
          className="h-4 w-4 rounded border-input text-primary"
        />
        <span>Jadikan alamat utama</span>
      </label>

      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="submit" variant="primary" size="sm" isLoading={isPending}>
          Simpan Alamat
        </Button>
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancel}
            disabled={isPending}
          >
            Batal
          </Button>
        ) : null}
      </div>
    </form>
  );
}
