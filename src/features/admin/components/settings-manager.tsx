"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Clock, ShieldAlert } from "lucide-react";
import { FormSection } from "@/components/admin/form-section";
import { ToastBanner } from "@/components/admin/status-ui";
import { Settings9bSections } from "./settings-9b-sections";
import { WhatsAppContactsSettings } from "./whatsapp-contacts-settings";
import type { WhatsAppContact } from "@/lib/whatsapp";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatOrderDateTime } from "@/features/orders/utils";
import { env } from "@/lib/env";
import { SITE_CONFIG } from "@/lib/site-config";
import { adminSetSettingAction } from "../actions";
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
    string
  >;
  const tmRaw = (settings.trust_metrics?.value ?? {}) as Record<string, string>;

  const cpUsingFallback = Object.keys(cpRaw).length === 0;
  const tmUsingFallback = Object.keys(tmRaw).length === 0;

  const [companyLegalName, setCompanyLegalName] = useState(
    cpRaw.companyLegalName ?? SITE_CONFIG.companyLegalName
  );
  const [email, setEmail] = useState(cpRaw.email ?? SITE_CONFIG.email);
  const [phoneDisplay, setPhoneDisplay] = useState(
    cpRaw.phoneDisplay ?? SITE_CONFIG.phoneDisplay
  );
  const [officeAddress, setOfficeAddress] = useState(
    cpRaw.officeAddress ?? SITE_CONFIG.officeAddress
  );
  const [operatingHours, setOperatingHours] = useState(
    cpRaw.operatingHours ?? SITE_CONFIG.operatingHours
  );
  const [whatsappNumber, setWhatsappNumber] = useState(
    cpRaw.whatsappNumber ?? env.whatsappNumber
  );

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

      {/* 0. Kontak WhatsApp Resmi (Fase 11B) */}
      <WhatsAppContactsSettings
        initialContacts={
          Array.isArray(settings.whatsapp_contacts?.value)
            ? (settings.whatsapp_contacts.value as WhatsAppContact[])
            : null
        }
        isPending={isPending}
        onSave={(contacts) => saveSetting("whatsapp_contacts", contacts)}
      />

      {/* 1. Profil Perusahaan & Kontak */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveSetting("company_profile", {
            companyLegalName,
            email,
            phoneDisplay,
            officeAddress,
            operatingHours,
            whatsappNumber,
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
              <Label htmlFor="set-legal">Nama Badan Usaha</Label>
              <Input
                id="set-legal"
                value={companyLegalName}
                onChange={(e) => setCompanyLegalName(e.target.value)}
                required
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
            <div className="space-y-1.5">
              <Label htmlFor="set-hours">Jam Operasional</Label>
              <Input
                id="set-hours"
                value={operatingHours}
                onChange={(e) => setOperatingHours(e.target.value)}
                required
              />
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
