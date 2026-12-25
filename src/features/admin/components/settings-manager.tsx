"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Clock, MapPin, ShieldAlert } from "lucide-react";
import { FormSection } from "@/components/admin/form-section";
import { ToastBanner } from "@/components/admin/status-ui";
import { Settings9bSections } from "./settings-9b-sections";
import { WhatsAppContactsSettings } from "./whatsapp-contacts-settings";
import {
  normalizeWhatsAppMode,
  type WhatsAppContact,
  type WhatsAppMode,
} from "@/lib/whatsapp";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatOrderDateTime } from "@/features/orders/utils";
import { env } from "@/lib/env";
import {
  formatOperatingHours,
  normalizeOperatingHours,
  type OperatingHoursSchedule,
} from "@/lib/operating-hours";
import { SITE_CONFIG } from "@/lib/site-config";
import { adminSetSettingAction } from "../actions";

const OfficeCoordPicker = dynamic(() => import("./office-coord-picker"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[280px] items-center justify-center rounded-xl border border-border bg-muted/30 text-xs text-muted-foreground">
      Memuat peta pemilih koordinat...
    </div>
  ),
});
import type {
  AdminAuditLogRow,
  AppSettingKey,
  AppSettingRow,
} from "../types";

export function SettingsManager({
  settings,
  auditHistory,
  currentAal,
}: {
  settings: Record<AppSettingKey, AppSettingRow | null>;
  auditHistory: AdminAuditLogRow[];
  currentAal: "aal1" | "aal2";
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  const cpRaw = (settings.company_profile?.value ?? {}) as Record<
    string,
    unknown
  >;
  const tmRaw = (settings.trust_metrics?.value ?? {}) as Record<string, string>;

  const cpUsingFallback = Object.keys(cpRaw).length === 0;
  const tmUsingFallback = Object.keys(tmRaw).length === 0;

  const [companyLegalName, setCompanyLegalName] = useState(
    typeof cpRaw.companyLegalName === "string"
      ? cpRaw.companyLegalName
      : SITE_CONFIG.companyLegalName
  );
  const [nib, setNib] = useState(
    typeof cpRaw.nib === "string" ? cpRaw.nib : ""
  );
  const [responsiblePerson, setResponsiblePerson] = useState(
    typeof cpRaw.responsiblePerson === "string" ? cpRaw.responsiblePerson : ""
  );
  const [email, setEmail] = useState(
    typeof cpRaw.email === "string" ? cpRaw.email : SITE_CONFIG.email
  );
  const [phoneDisplay, setPhoneDisplay] = useState(
    typeof cpRaw.phoneDisplay === "string"
      ? cpRaw.phoneDisplay
      : SITE_CONFIG.phoneDisplay
  );
  const [officeAddress, setOfficeAddress] = useState(
    typeof cpRaw.officeAddress === "string"
      ? cpRaw.officeAddress
      : SITE_CONFIG.officeAddress
  );
  const [opSchedule, setOpSchedule] = useState<OperatingHoursSchedule>(() =>
    normalizeOperatingHours(
      cpRaw.operating_hours,
      SITE_CONFIG.operatingHoursSchedule
    )
  );
  const [whatsappNumber, setWhatsappNumber] = useState(
    typeof cpRaw.whatsappNumber === "string"
      ? cpRaw.whatsappNumber
      : env.whatsappNumber
  );
  const [officeLat, setOfficeLat] = useState<number | null>(
    typeof cpRaw.officeLatitude === "number" ? cpRaw.officeLatitude : null
  );
  const [officeLng, setOfficeLng] = useState<number | null>(
    typeof cpRaw.officeLongitude === "number" ? cpRaw.officeLongitude : null
  );
  const [showCoordPicker, setShowCoordPicker] = useState(false);

  function toggleOpDay(day: number) {
    setOpSchedule((prev) => {
      const exists = prev.days.includes(day);
      if (exists && prev.days.length === 1) return prev;
      const nextDays = exists
        ? prev.days.filter((d) => d !== day)
        : [...prev.days, day].sort((a, b) => a - b);
      return { ...prev, days: nextDays };
    });
  }

  const [slaResponse, setSlaResponse] = useState(
    tmRaw.slaResponse ?? SITE_CONFIG.trustMetrics[0].value
  );
  const [unitCapacity, setUnitCapacity] = useState(
    tmRaw.unitCapacity ?? SITE_CONFIG.trustMetrics[1].value
  );
  const [minRental, setMinRental] = useState(
    tmRaw.minRental ?? SITE_CONFIG.trustMetrics[2].value
  );

  const [mfaRequired, setMfaRequired] = useState<boolean>(
    settings.admin_mfa_required?.value === true
  );
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(
    Number(settings.low_stock_threshold?.value ?? 3)
  );

  function saveSetting(key: AppSettingKey, value: unknown) {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminSetSettingAction({ key, value });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: res.message ?? "Pengaturan disimpan." });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <ToastBanner ok={feedback?.ok ?? false} message={feedback?.text ?? null} />

      {/* 0. Kontak WhatsApp Resmi (Fase 11B & 13) */}
      <WhatsAppContactsSettings
        initialContacts={
          Array.isArray(settings.whatsapp_contacts?.value)
            ? (settings.whatsapp_contacts.value as WhatsAppContact[])
            : null
        }
        initialMode={normalizeWhatsAppMode(settings.whatsapp_mode?.value)}
        isPending={isPending}
        onSave={(contacts) => saveSetting("whatsapp_contacts", contacts)}
        onSaveMode={(mode: WhatsAppMode) => saveSetting("whatsapp_mode", mode)}
      />

      {/* 1. Profil Perusahaan & Kontak */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveSetting("company_profile", {
            companyLegalName,
            nib: nib.trim() || null,
            responsiblePerson: responsiblePerson.trim() || null,
            email,
            phoneDisplay,
            officeAddress,
            operatingHours: formatOperatingHours(opSchedule, "id"),
            operating_hours: opSchedule,
            whatsappNumber,
            officeLatitude: officeLat,
            officeLongitude: officeLng,
          });
        }}
      >
        <FormSection
          title="Profil Perusahaan & Kontak Publik"
          description="Ditampilkan pada halaman Kontak, Tentang, dan Footer. Bila belum disimpan di DB, memakai nilai cadangan dari site-config."
        >
          <div className="flex items-center gap-2">
            <Badge variant={cpUsingFallback ? "warning" : "success"}>
              {cpUsingFallback
                ? "Belum diisi di DB (memakai cadangan)"
                : "Tersimpan di Database"}
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="set-legal">Nama Usaha / Penyelenggara</Label>
              <Input
                id="set-legal"
                value={companyLegalName}
                onChange={(e) => setCompanyLegalName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-nib">NIB (Nomor Induk Berusaha)</Label>
              <Input
                id="set-nib"
                value={nib}
                onChange={(e) => setNib(e.target.value)}
                placeholder="Isi NIB resmi (wajib sebelum launch)"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-pic">Nama Penanggung Jawab</Label>
              <Input
                id="set-pic"
                value={responsiblePerson}
                onChange={(e) => setResponsiblePerson(e.target.value)}
                placeholder="Nama lengkap penanggung jawab usaha (wajib sebelum launch)"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-email">Email Resmi</Label>
              <Input
                id="set-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-phone">Telepon Kantor</Label>
              <Input
                id="set-phone"
                value={phoneDisplay}
                onChange={(e) => setPhoneDisplay(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-wa">Nomor WhatsApp Bisnis (628...)</Label>
              <Input
                id="set-wa"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="6281234567890"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-addr">Alamat Kantor</Label>
              <Input
                id="set-addr"
                value={officeAddress}
                onChange={(e) => setOfficeAddress(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2 sm:col-span-2 rounded-xl border border-border bg-muted/20 p-3.5">
              <Label className="text-sm font-semibold">
                Jam Operasional Terstruktur (Dwibahasa ID & EN)
              </Label>
              <div className="flex flex-wrap gap-2">
                {[
                  { d: 1, label: "Sen" },
                  { d: 2, label: "Sel" },
                  { d: 3, label: "Rab" },
                  { d: 4, label: "Kam" },
                  { d: 5, label: "Jum" },
                  { d: 6, label: "Sab" },
                  { d: 7, label: "Min" },
                ].map((item) => {
                  const active = opSchedule.days.includes(item.d);
                  return (
                    <button
                      key={item.d}
                      type="button"
                      onClick={() => toggleOpDay(item.d)}
                      aria-pressed={active}
                      className={`min-h-[36px] rounded-lg border px-3 text-xs font-medium ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
                <div className="space-y-1">
                  <Label htmlFor="set-op-open" className="text-xs">
                    Jam Buka (HH:MM)
                  </Label>
                  <Input
                    id="set-op-open"
                    type="time"
                    value={opSchedule.open}
                    onChange={(e) =>
                      setOpSchedule((p) => ({ ...p, open: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="set-op-close" className="text-xs">
                    Jam Tutup (HH:MM)
                  </Label>
                  <Input
                    id="set-op-close"
                    type="time"
                    value={opSchedule.close}
                    onChange={(e) =>
                      setOpSchedule((p) => ({ ...p, close: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="set-op-tz" className="text-xs">
                    Zona Waktu
                  </Label>
                  <select
                    id="set-op-tz"
                    value={opSchedule.timezone}
                    onChange={(e) =>
                      setOpSchedule((p) => ({ ...p, timezone: e.target.value }))
                    }
                    className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  >
                    <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
                    <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
                    <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1 pt-1 text-xs text-muted-foreground">
                <p>
                  <strong className="text-foreground">Pratinjau ID:</strong>{" "}
                  {formatOperatingHours(opSchedule, "id")}
                </p>
                <p>
                  <strong className="text-foreground">Pratinjau EN:</strong>{" "}
                  {formatOperatingHours(opSchedule, "en")}
                </p>
              </div>
            </div>
            <div className="space-y-2 sm:col-span-2 rounded-xl border border-border bg-muted/20 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Label className="text-sm font-semibold">
                    Koordinat Kantor (Opsional, Peta Gratis OSM)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {officeLat !== null && officeLng !== null
                      ? `Tersimpan: ${officeLat.toFixed(6)}, ${officeLng.toFixed(6)}`
                      : "Belum diisi — halaman /kontak hanya menampilkan alamat & tautan Google Maps/OSM tanpa peta Leaflet."}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowCoordPicker((v) => !v)}
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showCoordPicker ? "Tutup Peta" : "Pilih Titik di Peta"}</span>
                  </Button>
                  {officeLat !== null || officeLng !== null ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setOfficeLat(null);
                        setOfficeLng(null);
                      }}
                    >
                      Hapus Koordinat
                    </Button>
                  ) : null}
                </div>
              </div>
              {showCoordPicker ? (
                <div className="space-y-2 pt-2">
                  <p className="text-xs text-muted-foreground">
                    Klik pada peta atau geser pin biru ke lokasi kantor Via Computama, lalu klik Simpan Profil Perusahaan.
                  </p>
                  <OfficeCoordPicker
                    latitude={officeLat}
                    longitude={officeLng}
                    onChange={({ lat, lng }) => {
                      setOfficeLat(lat);
                      setOfficeLng(lng);
                    }}
                  />
                </div>
              ) : null}
            </div>
          </div>

          <Button type="submit" variant="primary" size="md" isLoading={isPending}>
            Simpan Profil Perusahaan
          </Button>
        </FormSection>
      </form>

      {/* 2. Metrik Kepercayaan */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveSetting("trust_metrics", {
            slaResponse,
            unitCapacity,
            minRental,
          });
        }}
      >
        <FormSection
          title="Metrik Kepercayaan"
          description="Angka ringkas pada halaman utama (SLA kirim, kapasitas unit, minimal kontrak)."
        >
          <div>
            <Badge variant={tmUsingFallback ? "warning" : "success"}>
              {tmUsingFallback
                ? "Belum diisi di DB (memakai cadangan)"
                : "Tersimpan di Database"}
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="set-sla">SLA Respon / Kirim</Label>
              <Input
                id="set-sla"
                value={slaResponse}
                onChange={(e) => setSlaResponse(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-cap">Kapasitas Unit Siap Sewa</Label>
              <Input
                id="set-cap"
                value={unitCapacity}
                onChange={(e) => setUnitCapacity(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-min-rent">Minimal Kontrak Sewa</Label>
              <Input
                id="set-min-rent"
                value={minRental}
                onChange={(e) => setMinRental(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2 sm:col-span-2 rounded-xl border border-border bg-muted/20 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Label className="text-sm font-semibold">
                    Koordinat Kantor (Opsional, Peta Gratis OSM)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {officeLat !== null && officeLng !== null
                      ? `Tersimpan: ${officeLat.toFixed(6)}, ${officeLng.toFixed(6)}`
                      : "Belum diisi — halaman /kontak hanya menampilkan alamat & tautan Google Maps/OSM tanpa peta Leaflet."}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowCoordPicker((v) => !v)}
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showCoordPicker ? "Tutup Peta" : "Pilih Titik di Peta"}</span>
                  </Button>
                  {officeLat !== null || officeLng !== null ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setOfficeLat(null);
                        setOfficeLng(null);
                      }}
                    >
                      Hapus Koordinat
                    </Button>
                  ) : null}
                </div>
              </div>
              {showCoordPicker ? (
                <div className="space-y-2 pt-2">
                  <p className="text-xs text-muted-foreground">
                    Klik pada peta atau geser pin biru ke lokasi kantor Via Computama, lalu klik Simpan Profil Perusahaan.
                  </p>
                  <OfficeCoordPicker
                    latitude={officeLat}
                    longitude={officeLng}
                    onChange={({ lat, lng }) => {
                      setOfficeLat(lat);
                      setOfficeLng(lng);
                    }}
                  />
                </div>
              ) : null}
            </div>
          </div>

          <Button type="submit" variant="primary" size="md" isLoading={isPending}>
            Simpan Metrik Kepercayaan
          </Button>
        </FormSection>
      </form>

      {/* 3. Keamanan & Operasional Admin */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <FormSection
          title="Kewajiban MFA Admin (admin_mfa_required)"
          description="Di produksi WAJIB aktif. Pastikan Anda sudah mendaftarkan & memverifikasi TOTP di /admin/keamanan terlebih dahulu."
        >
          {currentAal !== "aal2" ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Sesi Anda saat ini berstatus AAL1. Daftarkan MFA di menu
                Keamanan & MFA sebelum mengaktifkan sakelar ini agar tidak
                terkunci.
              </span>
            </div>
          ) : null}

          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={mfaRequired}
              onChange={(e) => setMfaRequired(e.target.checked)}
              className="h-4 w-4 rounded border-input"
            />
            <span>Wajibkan MFA (AAL2) untuk seluruh akses Admin</span>
          </label>

          <Button
            type="button"
            variant="outline"
            size="md"
            isLoading={isPending}
            onClick={() => saveSetting("admin_mfa_required", mfaRequired)}
          >
            Simpan Kebijakan MFA
          </Button>
        </FormSection>

        <FormSection
          title="Ambang Batas Stok Rendah"
          description="Produk dengan stok jual atau sewa tersedia di bawah/sama dengan angka ini ditandai stok rendah."
        >
          <div className="max-w-xs space-y-1.5">
            <Label htmlFor="set-low-stock">Ambang Batas (Unit)</Label>
            <Input
              id="set-low-stock"
              type="number"
              min={0}
              max={1000}
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(Number(e.target.value))}
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="md"
            isLoading={isPending}
            onClick={() =>
              saveSetting("low_stock_threshold", Number(lowStockThreshold) || 0)
            }
          >
            Simpan Ambang Stok
          </Button>
        </FormSection>
      </div>

      {/* 3b. Pengantaran, Jadwal, Pembayaran & Invoice (Fase 9B) */}
      <Settings9bSections
        settings={settings}
        isPending={isPending}
        onSave={saveSetting}
      />

      {/* 4. Riwayat Perubahan Pengaturan */}
      <FormSection title="Riwayat Perubahan Pengaturan Terakhir">
        {auditHistory.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada perubahan pengaturan tercatat di audit log.
          </p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {auditHistory.map((ev) => (
              <li
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <div>
                  <p className="font-medium text-foreground">{ev.summary}</p>
                  <p className="text-xs text-muted-foreground">
                    Oleh {ev.actorName} · Kunci: {ev.entityId}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {formatOrderDateTime(ev.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </FormSection>
    </div>
  );
}
