"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Link } from "@/lib/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/lib/constants";
import { formatOperatingHours } from "@/lib/operating-hours";
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  MapPin,
  ShieldCheck,
  Trash2,
  Truck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  addDaysIso,
  getDayOfWeekUtc,
  getJakartaTodayIso,
} from "@/features/delivery/schemas";
import type { DeliveryZoneGeo } from "@/features/delivery/types";
import { evaluateCoverage } from "@/features/delivery/utils";
import type { AddressRow } from "@/features/orders/types";
import type { UserWarrantyRow } from "@/features/warranty/types";
import { SITE_CONFIG } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import {
  createServiceTicketAction,
  uploadTicketPhotosAction,
} from "../actions";
import {
  clearServiceDraft,
  createTicketSchema,
  DEVICE_TYPES,
  MAX_SERVICE_PHOTOS,
  readServiceDraft,
  SERVICE_ISSUE_CATEGORIES,
  validateServicePhotoFile,
  writeServiceDraft,
} from "../schemas";
import type {
  AcceptedRfqOption,
  PickupMethod,
  ServiceIssueCategory,
  TicketType,
} from "../types";

type Props = {
  warranties: UserWarrantyRow[];
  acceptedRfqs: AcceptedRfqOption[];
  addresses: AddressRow[];
  zones: DeliveryZoneGeo[];
  defaultContactName: string;
  defaultContactPhone: string;
  prefillWarrantyId?: string;
  prefillSerial?: string;
};

export function ServiceWizard({
  warranties,
  acceptedRfqs,
  addresses,
  zones,
  defaultContactName,
  defaultContactPhone,
  prefillWarrantyId,
  prefillSerial,
}: Props) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("service");

  const activeWarranties = useMemo(
    () => warranties.filter((w) => w.isActiveNow),
    [warranties]
  );

  const prefilledWarranty = useMemo(
    () => activeWarranties.find((w) => w.id === prefillWarrantyId) ?? null,
    [activeWarranties, prefillWarrantyId]
  );

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [relationMode, setRelationMode] = useState<
    "none" | "warranty" | "rfq"
  >(prefilledWarranty ? "warranty" : "none");
  const [warrantyId, setWarrantyId] = useState<string>(
    prefilledWarranty?.id ?? ""
  );
  const [rfqId, setRfqId] = useState<string>("");
  const [deviceType, setDeviceType] = useState<string>("Laptop");
  const [brand, setBrand] = useState<string>(
    prefilledWarranty?.productBrand ?? ""
  );
  const [model, setModel] = useState<string>(
    prefilledWarranty?.productName ?? ""
  );
  const [serialNumber, setSerialNumber] = useState<string>(
    prefilledWarranty?.serialNumber ?? prefillSerial ?? ""
  );
  const [category, setCategory] =
    useState<ServiceIssueCategory>("tidak_menyala");
  const [issueDescription, setIssueDescription] = useState<string>("");
  const [contactName, setContactName] = useState<string>(defaultContactName);
  const [contactPhone, setContactPhone] = useState<string>(defaultContactPhone);
  const [pickupMethod, setPickupMethod] =
    useState<PickupMethod>("antar_sendiri");
  const [addressId, setAddressId] = useState<string>(
    addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id ?? ""
  );
  const [preferredDate, setPreferredDate] = useState<string>("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [consent, setConsent] = useState<boolean>(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [createdTicket, setCreatedTicket] = useState<{
    id: string;
    ticketNumber: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();
  const submittingRef = useRef(false);
  const draftLoadedRef = useRef(false);

  const ticketType: TicketType =
    relationMode === "warranty" ? "warranty_claim" : "service";

  // Muat draf lokal sekali saat mount (kecuali ada prefill klaim garansi eksplisit)
  useEffect(() => {
    if (draftLoadedRef.current) return;
    draftLoadedRef.current = true;
    if (prefilledWarranty) return;

    const draft = readServiceDraft();
    if (!draft) return;
    if (draft.relationMode) setRelationMode(draft.relationMode);
    if (draft.warrantyId) setWarrantyId(draft.warrantyId);
    if (draft.rfqId) setRfqId(draft.rfqId);
    if (draft.deviceType) setDeviceType(draft.deviceType);
    if (draft.brand) setBrand(draft.brand);
    if (draft.model) setModel(draft.model);
    if (draft.serialNumber && !prefillSerial)
      setSerialNumber(draft.serialNumber);
    if (draft.category) setCategory(draft.category);
    if (draft.issueDescription) setIssueDescription(draft.issueDescription);
    if (draft.contactName) setContactName(draft.contactName);
    if (draft.contactPhone) setContactPhone(draft.contactPhone);
    if (draft.pickupMethod) setPickupMethod(draft.pickupMethod);
    if (draft.addressId) setAddressId(draft.addressId);
    if (draft.preferredDate) setPreferredDate(draft.preferredDate);
  }, [prefilledWarranty, prefillSerial]);

  // Simpan draf lokal otomatis (tanpa objek File)
  useEffect(() => {
    if (!draftLoadedRef.current || createdTicket) return;
    writeServiceDraft({
      ticketType,
      relationMode,
      warrantyId,
      rfqId,
      deviceType,
      brand,
      model,
      serialNumber,
      category,
      issueDescription,
      contactName,
      contactPhone,
      pickupMethod,
      addressId,
      preferredDate,
    });
  }, [
    ticketType,
    relationMode,
    warrantyId,
    rfqId,
    deviceType,
    brand,
    model,
    serialNumber,
    category,
    issueDescription,
    contactName,
    contactPhone,
    pickupMethod,
    addressId,
    preferredDate,
    createdTicket,
  ]);

  const { minDate, maxDate } = useMemo(() => {
    const today = getJakartaTodayIso();
    return {
      minDate: addDaysIso(today, 1),
      maxDate: addDaysIso(today, 30),
    };
  }, []);

  const selectedAddress = useMemo(
    () => addresses.find((a) => a.id === addressId) ?? null,
    [addresses, addressId]
  );

  const pickupCoverage = useMemo(() => {
    if (pickupMethod !== "jemput" || !selectedAddress) return null;
    return evaluateCoverage(
      selectedAddress.city,
      selectedAddress.district,
      zones
    );
  }, [pickupMethod, selectedAddress, zones]);

  const isSunday = Boolean(preferredDate) && getDayOfWeekUtc(preferredDate) === 0;

  function focusFirstError(fieldErrors: Record<string, string>) {
    const firstKey = Object.keys(fieldErrors)[0];
    if (!firstKey) return;
    const el = document.getElementById(`srv-${firstKey}`);
    el?.focus();
  }

  function handleWarrantySelect(nextId: string) {
    setWarrantyId(nextId);
    const found = activeWarranties.find((w) => w.id === nextId);
    if (found) {
      if (found.productBrand) setBrand(found.productBrand);
      if (found.productName) setModel(found.productName);
      setSerialNumber(found.serialNumber);
    }
  }

  function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    setPhotoError(null);
    const picked = Array.from(e.target.files ?? []);
    if (picked.length === 0) return;

    if (photos.length + picked.length > MAX_SERVICE_PHOTOS) {
      setPhotoError(`Maksimal ${MAX_SERVICE_PHOTOS} foto per tiket servis.`);
      return;
    }

    for (const file of picked) {
      const check = validateServicePhotoFile({
        name: file.name,
        size: file.size,
        type: file.type,
      });
      if (!check.valid) {
        setPhotoError(check.message);
        return;
      }
    }

    setPhotos((prev) => [...prev, ...picked]);
    e.target.value = "";
  }

  function validateStep1(): boolean {
    const nextErrs: Record<string, string> = {};
    if (relationMode === "warranty" && !warrantyId) {
      nextErrs.warrantyId = "Pilih garansi aktif untuk klaim garansi.";
    }
    if (relationMode === "rfq" && !rfqId) {
      nextErrs.rfqId = "Pilih penawaran sewa (RFQ) yang diterima.";
    }
    if (!deviceType.trim()) nextErrs.deviceType = "Pilih jenis perangkat.";
    if (brand.trim().length < 2) nextErrs.brand = "Merek minimal 2 karakter.";
    if (issueDescription.trim().length < 20) {
      nextErrs.issueDescription = "Deskripsi kendala minimal 20 karakter.";
    }
    if (contactName.trim().length < 2) {
      nextErrs.contactName = "Nama kontak minimal 2 karakter.";
    }
    if (contactPhone.trim().length < 8) {
      nextErrs.contactPhone = "Nomor telepon minimal 8 digit.";
    }

    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      focusFirstError(nextErrs);
      return false;
    }
    setErrors({});
    return true;
  }

  function validateStep2(): boolean {
    const nextErrs: Record<string, string> = {};
    if (pickupMethod === "jemput") {
      if (!addressId) {
        nextErrs.addressId = "Pilih alamat penjemputan terlebih dahulu.";
      } else if (pickupCoverage && pickupCoverage.status === "outside") {
        nextErrs.addressId =
          "Kota alamat terpilih di luar jangkauan jemput Jabodetabek.";
      }
    }
    if (isSunday) {
      nextErrs.preferredDate =
        "Layanan tidak beroperasi pada hari Minggu. Pilih Senin–Sabtu.";
    }
    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      focusFirstError(nextErrs);
      return false;
    }
    setErrors({});
    return true;
  }

  function handleSubmit() {
    if (submittingRef.current || isPending) return;
    setFormError(null);

    const payload = {
      ticketType,
      warrantyId: relationMode === "warranty" ? warrantyId || null : null,
      rfqId: relationMode === "rfq" ? rfqId || null : null,
      deviceType,
      brand,
      model,
      serialNumber,
      category,
      issueDescription,
      contactName,
      contactPhone,
      pickupMethod,
      addressId: pickupMethod === "jemput" ? addressId || null : null,
      preferredDate,
      consentAccepted: consent as true,
    };

    const parsed = createTicketSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0] ?? "form");
        if (!nextErrs[k]) nextErrs[k] = issue.message;
      }
      setErrors(nextErrs);
      setFormError(parsed.error.issues[0]?.message ?? "Periksa kembali isian.");
      focusFirstError(nextErrs);
      return;
    }

    submittingRef.current = true;
    startTransition(async () => {
      try {
        const res = await createServiceTicketAction(parsed.data);
        if (!res.success || !res.ticketId || !res.ticketNumber) {
          setFormError(res.message ?? "Gagal membuat tiket servis.");
          if (res.fieldErrors) setErrors(res.fieldErrors);
          return;
        }

        if (photos.length > 0) {
          const fd = new FormData();
          for (const file of photos) {
            fd.append("files", file);
          }
          const uploadRes = await uploadTicketPhotosAction(res.ticketId, fd);
          if (!uploadRes.success) {
            setFormError(
              `Tiket ${res.ticketNumber} dibuat, namun unggah foto gagal: ${uploadRes.message}`
            );
          }
        }

        clearServiceDraft();
        setCreatedTicket({ id: res.ticketId, ticketNumber: res.ticketNumber });
      } finally {
        submittingRef.current = false;
      }
    });
  }

  if (createdTicket) {
    return (
      <Card className="border-emerald-300 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/20">
        <CardContent className="space-y-4 py-10 text-center">
          <CheckCircle2
            className="mx-auto h-12 w-12 text-emerald-600"
            aria-hidden="true"
          />
          <h2 className="vcom-h2 font-bold text-foreground">
            {t("successTitle")}
          </h2>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            {t("successSubtitle")}
          </p>
          <div className="mx-auto inline-block rounded-xl border border-border bg-surface px-5 py-3">
            <p className="text-xs text-muted-foreground">
              {t("ticketNumberLabel")}
            </p>
            <p className="font-mono text-xl font-bold text-primary">
              {createdTicket.ticketNumber}
            </p>
          </div>
          <div className="pt-2">
            <Button variant="primary" size="lg" asChild>
              <Link href={`/akun/servis/${createdTicket.id}`}>
                {t("viewTicketBtn")}
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <ol className="grid grid-cols-3 gap-2 text-xs sm:text-sm">
        {[
          { num: 1 as const, label: t("wizardStep1") },
          { num: 2 as const, label: t("wizardStep2") },
          { num: 3 as const, label: t("wizardStep3") },
        ].map((s) => (
          <li
            key={s.num}
            className={cn(
              "rounded-xl border px-3 py-2.5 text-center font-medium transition",
              step === s.num
                ? "border-primary bg-primary/10 text-primary"
                : step > s.num
                  ? "border-emerald-300 bg-emerald-50/50 text-emerald-800 dark:border-emerald-900 dark:text-emerald-300"
                  : "border-border bg-surface text-muted-foreground"
            )}
          >
            {s.label}
          </li>
        ))}
      </ol>

      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-destructive/30 bg-destructive-subtle/60 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      {/* STEP 1: PERANGKAT */}
      {step === 1 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t("wizardStep1")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Hubungan dengan Garansi / RFQ */}
            <div className="space-y-2">
              <Label>{t("linkRelationLabel")}</Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(
                  [
                    { id: "none", label: t("relationNone") },
                    { id: "warranty", label: t("relationWarranty") },
                    { id: "rfq", label: t("relationRfq") },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={relationMode === opt.id}
                    onClick={() => setRelationMode(opt.id)}
                    className={cn(
                      "rounded-xl border px-3 py-2.5 text-left text-xs sm:text-sm transition",
                      relationMode === opt.id
                        ? "border-primary bg-primary/10 font-semibold text-primary"
                        : "border-border bg-surface text-foreground hover:bg-muted/40"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {relationMode === "warranty" ? (
              <div className="space-y-1.5 rounded-xl border border-primary/25 bg-surface-subtle/50 p-4">
                <Label htmlFor="srv-warrantyId">
                  {t("selectWarrantyLabel")}
                </Label>
                {activeWarranties.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {t("noActiveWarranty")}{" "}
                    <Link
                      href="/akun/garansi"
                      className="font-semibold text-primary underline"
                    >
                      Buka Garansi Saya
                    </Link>
                  </p>
                ) : (
                  <select
                    id="srv-warrantyId"
                    value={warrantyId}
                    onChange={(e) => handleWarrantySelect(e.target.value)}
                    aria-describedby={
                      errors.warrantyId ? "err-srv-warrantyId" : undefined
                    }
                    className="flex h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm"
                  >
                    <option value="">-- Pilih garansi aktif --</option>
                    {activeWarranties.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.serialNumber} — {w.productName ?? "Perangkat Via Computama"}{" "}
                        (s.d. {w.endDate})
                      </option>
                    ))}
                  </select>
                )}
                {errors.warrantyId ? (
                  <p
                    id="err-srv-warrantyId"
                    className="text-xs text-destructive"
                  >
                    {errors.warrantyId}
                  </p>
                ) : null}
              </div>
            ) : null}

            {relationMode === "rfq" ? (
              <div className="space-y-1.5 rounded-xl border border-border bg-muted/30 p-4">
                <Label htmlFor="srv-rfqId">{t("selectRfqLabel")}</Label>
                {acceptedRfqs.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {t("noAcceptedRfq")}
                  </p>
                ) : (
                  <select
                    id="srv-rfqId"
                    value={rfqId}
                    onChange={(e) => setRfqId(e.target.value)}
                    aria-describedby={
                      errors.rfqId ? "err-srv-rfqId" : undefined
                    }
                    className="flex h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm"
                  >
                    <option value="">-- Pilih penawaran sewa --</option>
                    {acceptedRfqs.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.rfqNumber} — {r.companyName}
                      </option>
                    ))}
                  </select>
                )}
                {errors.rfqId ? (
                  <p id="err-srv-rfqId" className="text-xs text-destructive">
                    {errors.rfqId}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="srv-deviceType">{t("deviceTypeLabel")}</Label>
                <select
                  id="srv-deviceType"
                  value={deviceType}
                  onChange={(e) => setDeviceType(e.target.value)}
                  className="flex h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm"
                >
                  {DEVICE_TYPES.map((dt) => (
                    <option key={dt.id} value={dt.id}>
                      {dt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="srv-brand">{t("brandLabel")}</Label>
                <Input
                  id="srv-brand"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Lenovo / HP / Dell / Apple"
                  aria-describedby={errors.brand ? "err-srv-brand" : undefined}
                />
                {errors.brand ? (
                  <p id="err-srv-brand" className="text-xs text-destructive">
                    {errors.brand}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="srv-model">{t("modelLabel")}</Label>
                <Input
                  id="srv-model"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="ThinkPad T14 Gen 4"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="srv-serialNumber">{t("serialLabel")}</Label>
                <Input
                  id="srv-serialNumber"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="DEMO-SN-1001"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="srv-category">{t("categoryLabel")}</Label>
              <select
                id="srv-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as ServiceIssueCategory)
                }
                className="flex h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm"
              >
                {SERVICE_ISSUE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t(`categories.${cat}`)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="srv-issueDescription">
                {t("descriptionLabel")}
              </Label>
              <Textarea
                id="srv-issueDescription"
                rows={4}
                value={issueDescription}
                onChange={(e) => setIssueDescription(e.target.value)}
                placeholder={t("descriptionPlaceholder")}
                aria-describedby={
                  errors.issueDescription
                    ? "err-srv-issueDescription"
                    : undefined
                }
              />
              {errors.issueDescription ? (
                <p
                  id="err-srv-issueDescription"
                  className="text-xs text-destructive"
                >
                  {errors.issueDescription}
                </p>
              ) : null}
            </div>

            <Separator />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="srv-contactName">{t("contactNameLabel")}</Label>
                <Input
                  id="srv-contactName"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  aria-describedby={
                    errors.contactName ? "err-srv-contactName" : undefined
                  }
                />
                {errors.contactName ? (
                  <p
                    id="err-srv-contactName"
                    className="text-xs text-destructive"
                  >
                    {errors.contactName}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="srv-contactPhone">
                  {t("contactPhoneLabel")}
                </Label>
                <Input
                  id="srv-contactPhone"
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  aria-describedby={
                    errors.contactPhone ? "err-srv-contactPhone" : undefined
                  }
                />
                {errors.contactPhone ? (
                  <p
                    id="err-srv-contactPhone"
                    className="text-xs text-destructive"
                  >
                    {errors.contactPhone}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={() => {
                  if (validateStep1()) setStep(2);
                }}
              >
                Lanjut ke Foto & Penyerahan
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* STEP 2: FOTO & PENYERAHAN */}
      {step === 2 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t("wizardStep2")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Upload Foto */}
            <div className="space-y-2">
              <Label htmlFor="srv-photos">{t("photosLabel")}</Label>
              <label
                htmlFor="srv-photos"
                className="flex min-h-[60px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface-muted/40 px-4 py-3 text-sm font-medium text-foreground hover:border-primary/50"
              >
                <FileUp className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  Pilih Foto ({photos.length}/{MAX_SERVICE_PHOTOS})
                </span>
              </label>
              <input
                id="srv-photos"
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handlePhotoPick}
                className="sr-only"
              />
              {photoError ? (
                <p role="alert" className="text-xs text-destructive">
                  {photoError}
                </p>
              ) : null}
              {photos.length > 0 ? (
                <ul className="space-y-1.5 text-xs">
                  {photos.map((f, idx) => (
                    <li
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2"
                    >
                      <span className="truncate">{f.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="ml-2 text-destructive hover:underline"
                        aria-label={`Hapus ${f.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <Separator />

            {/* Metode Penyerahan */}
            <div className="space-y-2">
              <Label>{t("pickupMethodLabel")}</Label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  aria-pressed={pickupMethod === "antar_sendiri"}
                  onClick={() => setPickupMethod("antar_sendiri")}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-4 text-left transition",
                    pickupMethod === "antar_sendiri"
                      ? "border-primary bg-primary/10"
                      : "border-border bg-surface hover:bg-muted/40"
                  )}
                >
                  <MapPin
                    className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {t("pickupDropoff")}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {SITE_CONFIG.serviceConfig.dropoffAddress} ·{" "}
                      {formatOperatingHours(
                        SITE_CONFIG.serviceConfig.dropoffHoursSchedule,
                        locale
                      )}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  aria-pressed={pickupMethod === "jemput"}
                  onClick={() => setPickupMethod("jemput")}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-4 text-left transition",
                    pickupMethod === "jemput"
                      ? "border-primary bg-primary/10"
                      : "border-border bg-surface hover:bg-muted/40"
                  )}
                >
                  <Truck
                    className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {t("pickupJemput")}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Penjemputan armada internal khusus wilayah Jabodetabek.
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {pickupMethod === "jemput" ? (
              <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="srv-addressId">
                    {t("selectAddressLabel")}
                  </Label>
                  <Link
                    href="/akun/alamat"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Kelola / Tambah Alamat
                  </Link>
                </div>
                {addresses.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Anda belum memiliki alamat tersimpan. Tambahkan alamat
                    Jabodetabek di menu Alamat terlebih dahulu.
                  </p>
                ) : (
                  <select
                    id="srv-addressId"
                    value={addressId}
                    onChange={(e) => setAddressId(e.target.value)}
                    aria-describedby={
                      errors.addressId ? "err-srv-addressId" : undefined
                    }
                    className="flex h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm"
                  >
                    <option value="">-- Pilih alamat penjemputan --</option>
                    {addresses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label} — {a.district}, {a.city} ({a.street})
                      </option>
                    ))}
                  </select>
                )}

                {pickupCoverage ? (
                  <div className="pt-1">
                    {pickupCoverage.status === "covered" ? (
                      <Badge variant="success">
                        Area tercakup penjemputan Jabodetabek
                      </Badge>
                    ) : pickupCoverage.status === "needs_confirmation" ? (
                      <Badge variant="warning">
                        Kota Jabodetabek — jadwal jemput dikonfirmasi tim
                      </Badge>
                    ) : (
                      <Badge variant="destructive">
                        Di luar area jemput Jabodetabek
                      </Badge>
                    )}
                  </div>
                ) : null}

                {errors.addressId ? (
                  <p
                    id="err-srv-addressId"
                    className="text-xs text-destructive"
                  >
                    {errors.addressId}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="srv-preferredDate">
                {t("preferredDateLabel")}
              </Label>
              <Input
                id="srv-preferredDate"
                type="date"
                min={minDate}
                max={maxDate}
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                aria-describedby={
                  errors.preferredDate ? "err-srv-preferredDate" : undefined
                }
              />
              {isSunday || errors.preferredDate ? (
                <p
                  id="err-srv-preferredDate"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {errors.preferredDate ??
                    "Layanan tidak beroperasi pada hari Minggu. Pilih Senin–Sabtu."}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => setStep(1)}
              >
                Kembali
              </Button>
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={() => {
                  if (validateStep2()) setStep(3);
                }}
              >
                Lanjut ke Tinjauan
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* STEP 3: TINJAU & KIRIM */}
      {step === 3 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t("wizardStep3")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <dl className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/30 p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">
                  {t("ticketTypeLabel")}
                </dt>
                <dd className="mt-0.5 font-semibold text-foreground flex items-center gap-1.5">
                  {ticketType === "warranty_claim" ? (
                    <>
                      <ShieldCheck
                        className="h-4 w-4 text-emerald-600"
                        aria-hidden="true"
                      />
                      <span>{t("typeWarranty")}</span>
                    </>
                  ) : (
                    <span>{t("typeService")}</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Perangkat</dt>
                <dd className="mt-0.5 font-semibold text-foreground">
                  {deviceType} · {brand} {model}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Kategori</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {t(`categories.${category}`)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">
                  Metode Penyerahan
                </dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {pickupMethod === "jemput"
                    ? `${t("pickupJemput")} (${selectedAddress?.district ?? ""}, ${selectedAddress?.city ?? ""})`
                    : t("pickupDropoff")}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted-foreground">
                  Deskripsi Kendala
                </dt>
                <dd className="mt-0.5 text-foreground whitespace-pre-line">
                  {issueDescription}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Kontak</dt>
                <dd className="mt-0.5 text-foreground">
                  {contactName} ({contactPhone})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Foto Terlampir</dt>
                <dd className="mt-0.5 text-foreground">
                  {photos.length > 0 ? `${photos.length} foto` : "Tidak ada"}
                </dd>
              </div>
            </dl>

            <p className="text-xs text-muted-foreground">
              {SITE_CONFIG.serviceConfig.costNotice}
            </p>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-foreground">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-input text-primary"
              />
              <span>
                {t("consentPrefix")}{" "}
                <Link
                  href="/kebijakan-privasi"
                  className="font-semibold text-primary underline"
                >
                  Kebijakan Privasi
                </Link>
                .
              </span>
            </label>

            <div className="flex flex-wrap justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => setStep(2)}
                disabled={isPending}
              >
                Kembali
              </Button>
              <Button
                type="button"
                variant="primary"
                size="lg"
                isLoading={isPending}
                disabled={isPending || !consent}
                onClick={handleSubmit}
              >
                {isPending ? t("submittingBtn") : t("submitBtn")}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
