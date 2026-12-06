"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  Check,
  FileUp,
  Minus,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { formatRupiah } from "@/features/catalog/utils";
import { cn } from "@/lib/utils";
import { submitRfqAction } from "../actions";
import {
  MAX_RFQ_DURATION_DAYS,
  MAX_RFQ_FILES,
  MAX_RFQ_ITEMS,
  MAX_RFQ_QTY,
  getTodayIsoDate,
  rfqStep1Schema,
  rfqStep2Schema,
  rfqStep3Schema,
  rfqSubmitSchema,
  validateRfqFileList,
} from "../schemas";
import type {
  RfqDraftItem,
  RfqDraftState,
  RfqRentalProductOption,
} from "../types";
import { calculateIndicativeTotals } from "../utils";
import { RfqConfirmation } from "./rfq-confirmation";

const DRAFT_STORAGE_KEY = "vcom_rfq_draft_v1";
const OUTSIDE_OPTION = "__outside__";

type RfqWizardProps = {
  products: RfqRentalProductOption[];
  cities: string[];
  initialProductSlug?: string;
  isAuthenticated: boolean;
  whatsappNumber?: string;
  prefill?: {
    companyName?: string | null;
    contactName?: string | null;
    contactEmail?: string | null;
    contactPhone?: string | null;
  };
};

function getDefaultDraft(
  prefill?: RfqWizardProps["prefill"]
): RfqDraftState {
  return {
    items: [],
    startDate: getTodayIsoDate(),
    durationValue: 1,
    durationUnit: "months",
    city: "",
    customCity: "",
    deliveryAddress: "",
    notes: "",
    companyName: prefill?.companyName ?? "",
    contactName: prefill?.contactName ?? "",
    contactEmail: prefill?.contactEmail ?? "",
    contactPhone: prefill?.contactPhone ?? "",
    contactRole: "",
  };
}

export function RfqWizard({
  products,
  cities,
  initialProductSlug,
  isAuthenticated,
  whatsappNumber,
  prefill,
}: RfqWizardProps) {
  const t = useTranslations("rfq");
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [draft, setDraft] = useState<RfqDraftState>(() =>
    getDefaultDraft(prefill)
  );
  const [companyNpwp, setCompanyNpwp] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    rfqId: string;
    rfqNumber: string;
  } | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [isPending, startTransition] = useTransition();
  const formContainerRef = useRef<HTMLDivElement>(null);

  const productsById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  // 1. Muat draf lokal (try/catch aman) + tambahkan ?produk=<slug> bila ada
  useEffect(() => {
    let loaded = getDefaultDraft(prefill);
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<RfqDraftState>;
        loaded = {
          ...loaded,
          ...parsed,
          companyName: parsed.companyName || loaded.companyName,
          contactName: parsed.contactName || loaded.contactName,
          contactEmail: parsed.contactEmail || loaded.contactEmail,
          contactPhone: parsed.contactPhone || loaded.contactPhone,
        };
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }

    if (initialProductSlug) {
      const match = products.find((p) => p.slug === initialProductSlug);
      if (match && !loaded.items.some((item) => item.productId === match.id)) {
        loaded = {
          ...loaded,
          items: [
            ...loaded.items,
            { productId: match.id, quantity: match.minQty },
          ],
        };
      }
    }

    setDraft(loaded);
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialProductSlug]);

  // 2. Simpan draf otomatis ke localStorage (tanpa NPWP dan tanpa File)
  useEffect(() => {
    if (!hydrated || submittedResult) return;
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Abaikan quota / private mode error
    }
  }, [draft, hydrated, submittedResult]);

  const durationDays =
    draft.durationUnit === "months"
      ? draft.durationValue * 30
      : draft.durationValue;

  const indicative = useMemo(
    () => calculateIndicativeTotals(draft.items, productsById, durationDays),
    [draft.items, productsById, durationDays]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const selectedIds = new Set(draft.items.map((i) => i.productId));
    return products
      .filter((p) => !selectedIds.has(p.id))
      .filter((p) =>
        q
          ? p.name.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q)
          : true
      )
      .slice(0, 6);
  }, [products, draft.items, searchQuery]);

  const focusFirstError = (errors: Record<string, string>) => {
    const firstKey = Object.keys(errors)[0];
    if (!firstKey) return;
    requestAnimationFrame(() => {
      const el = formContainerRef.current?.querySelector<HTMLElement>(
        `[data-field="${firstKey}"]`
      );
      el?.focus();
    });
  };

  const addProduct = (product: RfqRentalProductOption) => {
    if (draft.items.length >= MAX_RFQ_ITEMS) return;
    setDraft((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { productId: product.id, quantity: product.minQty },
      ],
    }));
    setSearchQuery("");
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.items;
      return next;
    });
  };

  const updateItemQuantity = (productId: string, nextQty: number) => {
    const product = productsById.get(productId);
    const min = product?.minQty ?? 1;
    const clamped = Math.min(MAX_RFQ_QTY, Math.max(min, nextQty));
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.productId === productId ? { ...item, quantity: clamped } : item
      ),
    }));
  };

  const removeItem = (productId: string) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.productId !== productId),
    }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files ?? []);
    const combined = [...files, ...incoming].slice(0, MAX_RFQ_FILES);
    const check = validateRfqFileList(
      combined.map((f) => ({ name: f.name, size: f.size, type: f.type }))
    );

    if (!check.valid) {
      setFieldErrors((prev) => ({ ...prev, files: check.message }));
      e.target.value = "";
      return;
    }

    setFiles(combined);
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.files;
      return next;
    });
    e.target.value = "";
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const isOutside = draft.city === OUTSIDE_OPTION;
  const effectiveCity = isOutside ? draft.customCity.trim() : draft.city;

  const validateCurrentStep = (targetStep: 1 | 2 | 3): boolean => {
    setFormError(null);
    if (targetStep === 1) {
      const res = rfqStep1Schema.safeParse({ items: draft.items });
      if (!res.success) {
        const errs = { items: res.error.issues[0]?.message ?? "" };
        setFieldErrors(errs);
        focusFirstError(errs);
        return false;
      }
      setFieldErrors({});
      return true;
    }

    if (targetStep === 2) {
      const res = rfqStep2Schema.safeParse({
        startDate: draft.startDate,
        durationDays,
        city: effectiveCity,
        isOutsideJabodetabek: isOutside,
        deliveryAddress: draft.deliveryAddress,
        notes: draft.notes,
      });
      const errs: Record<string, string> = {};
      if (!res.success) {
        for (const issue of res.error.issues) {
          const key = String(issue.path[0] ?? "startDate");
          if (!errs[key]) errs[key] = issue.message;
        }
      }
      if (durationDays < indicative.requiredMinDurationDays) {
        errs.durationDays = `Durasi minimal untuk unit yang dipilih adalah ${indicative.requiredMinDurationDays} hari.`;
      }
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        focusFirstError(errs);
        return false;
      }
      setFieldErrors({});
      return true;
    }

    const res = rfqStep3Schema.safeParse({
      companyName: draft.companyName,
      contactName: draft.contactName,
      contactEmail: draft.contactEmail,
      contactPhone: draft.contactPhone,
      contactRole: draft.contactRole,
      companyNpwp,
    });
    if (!res.success) {
      const errs: Record<string, string> = {};
      for (const issue of res.error.issues) {
        const key = String(issue.path[0] ?? "companyName");
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      focusFirstError(errs);
      return false;
    }

    const fileCheck = validateRfqFileList(
      files.map((f) => ({ name: f.name, size: f.size, type: f.type }))
    );
    if (!fileCheck.valid) {
      const errs = { files: fileCheck.message };
      setFieldErrors(errs);
      focusFirstError(errs);
      return false;
    }

    setFieldErrors({});
    return true;
  };

  const handleNext = () => {
    if (step < 4 && validateCurrentStep(step as 1 | 2 | 3)) {
      setStep((prev) => (prev + 1) as 1 | 2 | 3 | 4);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBack = () => {
    setFormError(null);
    setFieldErrors({});
    setStep((prev) => Math.max(1, prev - 1) as 1 | 2 | 3 | 4);
  };

  const handleSubmit = () => {
    setFormError(null);
    const payload = {
      items: draft.items,
      startDate: draft.startDate,
      durationDays,
      city: effectiveCity,
      isOutsideJabodetabek: isOutside,
      deliveryAddress: draft.deliveryAddress,
      notes: draft.notes,
      companyName: draft.companyName,
      contactName: draft.contactName,
      contactEmail: draft.contactEmail,
      contactPhone: draft.contactPhone,
      contactRole: draft.contactRole,
      companyNpwp,
      consentAccepted,
    };

    const parsed = rfqSubmitSchema.safeParse(payload);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      focusFirstError(errs);
      return;
    }

    const formData = new FormData();
    formData.set("payload", JSON.stringify(parsed.data));
    for (const file of files) {
      formData.append("files", file);
    }

    startTransition(async () => {
      const result = await submitRfqAction(formData);
      if (!result.success) {
        setFormError(result.message ?? "Gagal mengirim permintaan.");
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
          focusFirstError(result.fieldErrors);
        }
        return;
      }

      try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Abaikan
      }

      setSubmittedResult({
        rfqId: result.rfqId ?? "",
        rfqNumber: result.rfqNumber ?? "",
      });
    });
  };

  if (submittedResult) {
    return (
      <RfqConfirmation
        rfqId={submittedResult.rfqId}
        rfqNumber={submittedResult.rfqNumber}
        whatsappNumber={whatsappNumber}
      />
    );
  }

  const stepsMeta = [
    { num: 1 as const, label: t("steps.units") },
    { num: 2 as const, label: t("steps.schedule") },
    { num: 3 as const, label: t("steps.company") },
    { num: 4 as const, label: t("steps.review") },
  ];

  return (
    <div ref={formContainerRef} className="space-y-6">
      {/* Stepper Indicator */}
      <nav aria-label="Langkah formulir penawaran">
        <ol className="grid grid-cols-4 gap-2">
          {stepsMeta.map((item) => {
            const isCurrent = step === item.num;
            const isDone = step > item.num;
            return (
              <li
                key={item.num}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition-colors sm:flex-row sm:justify-center sm:gap-2 sm:p-3",
                  isCurrent
                    ? "border-primary bg-surface-subtle text-primary"
                    : isDone
                      ? "border-primary/30 bg-background text-foreground"
                      : "border-border bg-background text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    isCurrent || isDone
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {isDone ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    item.num
                  )}
                </span>
                <span className="text-[11px] font-semibold sm:text-xs">
                  {item.label}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive-subtle/60 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      <Card>
        <CardContent className="space-y-6 p-5 sm:p-8">
          {/* STEP 1: UNIT */}
          {step === 1 ? (
            <div className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="rfq-product-search">
                  {t("wizard.searchProductLabel")}
                </Label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="rfq-product-search"
                    data-field="items"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t("wizard.searchProductPlaceholder")}
                    className="pl-10"
                    aria-describedby={
                      fieldErrors.items ? "err-items" : undefined
                    }
                  />
                </div>
                {fieldErrors.items ? (
                  <p id="err-items" className="text-xs text-destructive">
                    {fieldErrors.items}
                  </p>
                ) : null}

                {/* Combobox Results */}
                <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                  {filteredProducts.length === 0 ? (
                    <p className="px-4 py-3 text-xs text-muted-foreground">
                      {t("wizard.noMatchingProduct")}
                    </p>
                  ) : (
                    filteredProducts.map((product) => (
                      <div
                        key={product.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-muted/50"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {product.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatRupiah(product.pricePerMonth)}/bln ·{" "}
                            {t("wizard.minQtyNote", {
                              qty: product.minQty,
                              days: product.minDurationDays,
                            })}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => addProduct(product)}
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          <span>{t("wizard.addUnitBtn")}</span>
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <h2 className="text-base font-semibold text-foreground">
                  {t("wizard.selectedUnitsTitle")} ({draft.items.length})
                </h2>

                {draft.items.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    {t("wizard.noUnitsSelected")}
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {draft.items.map((item: RfqDraftItem) => {
                      const prod = productsById.get(item.productId);
                      if (!prod) return null;
                      return (
                        <li
                          key={item.productId}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-semibold text-foreground">
                              {prod.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatRupiah(prod.pricePerDay)}/hari ·{" "}
                              {formatRupiah(prod.pricePerMonth)}/bln ·{" "}
                              {t("wizard.minQtyNote", {
                                qty: prod.minQty,
                                days: prod.minDurationDays,
                              })}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <div
                              className="inline-flex items-center rounded-xl border border-border"
                              role="group"
                              aria-label={`Jumlah unit ${prod.name}`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  updateItemQuantity(
                                    item.productId,
                                    item.quantity - 1
                                  )
                                }
                                disabled={item.quantity <= prod.minQty}
                                aria-label="Kurangi jumlah"
                                className="flex h-11 w-11 items-center justify-center text-foreground hover:bg-muted disabled:opacity-40 cursor-pointer rounded-l-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                              >
                                <Minus className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <input
                                type="number"
                                min={prod.minQty}
                                max={MAX_RFQ_QTY}
                                value={item.quantity}
                                onChange={(e) =>
                                  updateItemQuantity(
                                    item.productId,
                                    Number(e.target.value) || prod.minQty
                                  )
                                }
                                aria-label={`Input jumlah ${prod.name}`}
                                className="h-11 w-16 border-x border-border bg-background text-center text-sm font-semibold focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateItemQuantity(
                                    item.productId,
                                    item.quantity + 1
                                  )
                                }
                                disabled={item.quantity >= MAX_RFQ_QTY}
                                aria-label="Tambah jumlah"
                                className="flex h-11 w-11 items-center justify-center text-foreground hover:bg-muted disabled:opacity-40 cursor-pointer rounded-r-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                              >
                                <Plus className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>

                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeItem(item.productId)}
                              aria-label={t("wizard.removeUnit")}
                            >
                              <Trash2
                                className="h-4 w-4 text-destructive"
                                aria-hidden="true"
                              />
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {draft.items.length > 0 ? (
                  <div className="rounded-xl border border-primary/20 bg-surface-subtle/70 p-4 space-y-2">
                    <p className="text-xs font-semibold text-primary uppercase">
                      {t("wizard.indicativeTitle")} ({indicative.totalUnits}{" "}
                      unit)
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {t("wizard.indicativeDaily")}
                        </p>
                        <p className="text-base font-bold text-foreground">
                          {formatRupiah(indicative.dailyTotal)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {t("wizard.indicativeMonthly")}
                        </p>
                        <p className="text-base font-bold text-primary">
                          {formatRupiah(indicative.monthlyTotal)}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {t("wizard.indicativeDisclaimer")}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* STEP 2: KEBUTUHAN */}
          {step === 2 ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="rfq-start-date">
                    {t("wizard.startDateLabel")}
                  </Label>
                  <Input
                    id="rfq-start-date"
                    data-field="startDate"
                    type="date"
                    min={getTodayIsoDate()}
                    value={draft.startDate}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        startDate: e.target.value,
                      }))
                    }
                    aria-describedby={
                      fieldErrors.startDate ? "err-startDate" : undefined
                    }
                  />
                  {fieldErrors.startDate ? (
                    <p id="err-startDate" className="text-xs text-destructive">
                      {fieldErrors.startDate}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rfq-duration">
                    {t("wizard.durationLabel")}
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="rfq-duration"
                      data-field="durationDays"
                      type="number"
                      min={1}
                      max={
                        draft.durationUnit === "months"
                          ? 36
                          : MAX_RFQ_DURATION_DAYS
                      }
                      value={draft.durationValue}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          durationValue: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className="w-28"
                      aria-describedby={
                        fieldErrors.durationDays ? "err-durationDays" : undefined
                      }
                    />
                    <Select
                      value={draft.durationUnit}
                      onValueChange={(val) =>
                        setDraft((prev) => ({
                          ...prev,
                          durationUnit: val as "days" | "months",
                        }))
                      }
                    >
                      <SelectTrigger aria-label={t("wizard.durationLabel")}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="months">
                          {t("wizard.durationMonths")}
                        </SelectItem>
                        <SelectItem value="days">
                          {t("wizard.durationDays")}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Total: {durationDays} hari (min.{" "}
                    {indicative.requiredMinDurationDays} hari)
                  </p>
                  {fieldErrors.durationDays ? (
                    <p
                      id="err-durationDays"
                      className="text-xs text-destructive"
                    >
                      {fieldErrors.durationDays}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rfq-city">{t("wizard.cityLabel")}</Label>
                <Select
                  value={draft.city}
                  onValueChange={(val) =>
                    setDraft((prev) => ({ ...prev, city: val }))
                  }
                >
                  <SelectTrigger
                    id="rfq-city"
                    data-field="city"
                    aria-describedby={
                      fieldErrors.city ? "err-city" : undefined
                    }
                  >
                    <SelectValue placeholder={t("wizard.cityPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {cities.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                    <SelectItem value={OUTSIDE_OPTION}>
                      {t("wizard.outsideJabodetabekOption")}
                    </SelectItem>
                  </SelectContent>
                </Select>
                {fieldErrors.city ? (
                  <p id="err-city" className="text-xs text-destructive">
                    {fieldErrors.city}
                  </p>
                ) : null}
              </div>

              {isOutside ? (
                <div className="space-y-2 rounded-xl border border-warning/40 bg-warning-subtle/50 p-4">
                  <p className="text-xs font-medium text-warning-foreground">
                    {t("wizard.outsideNotice")}
                  </p>
                  <div className="space-y-1.5">
                    <Label htmlFor="rfq-custom-city">
                      {t("wizard.customCityLabel")}
                    </Label>
                    <Input
                      id="rfq-custom-city"
                      value={draft.customCity}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          customCity: e.target.value,
                        }))
                      }
                      placeholder={t("wizard.customCityPlaceholder")}
                    />
                  </div>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="rfq-address">{t("wizard.addressLabel")}</Label>
                <Textarea
                  id="rfq-address"
                  data-field="deliveryAddress"
                  value={draft.deliveryAddress}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      deliveryAddress: e.target.value,
                    }))
                  }
                  placeholder={t("wizard.addressPlaceholder")}
                  aria-describedby={
                    fieldErrors.deliveryAddress
                      ? "err-deliveryAddress"
                      : undefined
                  }
                />
                {fieldErrors.deliveryAddress ? (
                  <p
                    id="err-deliveryAddress"
                    className="text-xs text-destructive"
                  >
                    {fieldErrors.deliveryAddress}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rfq-notes">{t("wizard.notesLabel")}</Label>
                <Textarea
                  id="rfq-notes"
                  data-field="notes"
                  value={draft.notes}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  placeholder={t("wizard.notesPlaceholder")}
                  aria-describedby={fieldErrors.notes ? "err-notes" : undefined}
                />
                {fieldErrors.notes ? (
                  <p id="err-notes" className="text-xs text-destructive">
                    {fieldErrors.notes}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* STEP 3: PERUSAHAAN & KONTAK */}
          {step === 3 ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="rfq-company">
                    {t("wizard.companyNameLabel")}
                  </Label>
                  <Input
                    id="rfq-company"
                    data-field="companyName"
                    value={draft.companyName}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        companyName: e.target.value,
                      }))
                    }
                    placeholder={t("wizard.companyNamePlaceholder")}
                    aria-describedby={
                      fieldErrors.companyName ? "err-companyName" : undefined
                    }
                  />
                  {fieldErrors.companyName ? (
                    <p
                      id="err-companyName"
                      className="text-xs text-destructive"
                    >
                      {fieldErrors.companyName}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rfq-contact-name">
                    {t("wizard.contactNameLabel")}
                  </Label>
                  <Input
                    id="rfq-contact-name"
                    data-field="contactName"
                    value={draft.contactName}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        contactName: e.target.value,
                      }))
                    }
                    placeholder={t("wizard.contactNamePlaceholder")}
                    aria-describedby={
                      fieldErrors.contactName ? "err-contactName" : undefined
                    }
                  />
                  {fieldErrors.contactName ? (
                    <p
                      id="err-contactName"
                      className="text-xs text-destructive"
                    >
                      {fieldErrors.contactName}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rfq-contact-role">
                    {t("wizard.contactRoleLabel")}
                  </Label>
                  <Input
                    id="rfq-contact-role"
                    value={draft.contactRole}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        contactRole: e.target.value,
                      }))
                    }
                    placeholder={t("wizard.contactRolePlaceholder")}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rfq-email">
                    {t("wizard.contactEmailLabel")}
                  </Label>
                  <Input
                    id="rfq-email"
                    data-field="contactEmail"
                    type="email"
                    value={draft.contactEmail}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        contactEmail: e.target.value,
                      }))
                    }
                    placeholder={t("wizard.contactEmailPlaceholder")}
                    aria-describedby={
                      fieldErrors.contactEmail ? "err-contactEmail" : undefined
                    }
                  />
                  {fieldErrors.contactEmail ? (
                    <p
                      id="err-contactEmail"
                      className="text-xs text-destructive"
                    >
                      {fieldErrors.contactEmail}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rfq-phone">
                    {t("wizard.contactPhoneLabel")}
                  </Label>
                  <Input
                    id="rfq-phone"
                    data-field="contactPhone"
                    type="tel"
                    value={draft.contactPhone}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        contactPhone: e.target.value,
                      }))
                    }
                    placeholder={t("wizard.contactPhonePlaceholder")}
                    aria-describedby={
                      fieldErrors.contactPhone ? "err-contactPhone" : undefined
                    }
                  />
                  {fieldErrors.contactPhone ? (
                    <p
                      id="err-contactPhone"
                      className="text-xs text-destructive"
                    >
                      {fieldErrors.contactPhone}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="rfq-npwp">{t("wizard.npwpLabel")}</Label>
                  <Input
                    id="rfq-npwp"
                    value={companyNpwp}
                    onChange={(e) => setCompanyNpwp(e.target.value)}
                    placeholder={t("wizard.npwpPlaceholder")}
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="rfq-files">{t("wizard.documentsLabel")}</Label>
                <p className="text-xs text-muted-foreground">
                  {t("wizard.documentsHint")}
                </p>
                <label
                  htmlFor="rfq-files"
                  className="flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface-muted/50 px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary/50"
                >
                  <FileUp
                    className="h-4 w-4 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    Pilih Dokumen ({files.length}/{MAX_RFQ_FILES})
                  </span>
                </label>
                <input
                  id="rfq-files"
                  data-field="files"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  multiple
                  onChange={handleFileChange}
                  disabled={files.length >= MAX_RFQ_FILES}
                  className="sr-only"
                />
                {fieldErrors.files ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.files}
                  </p>
                ) : null}

                {files.length > 0 ? (
                  <ul className="space-y-1.5 pt-1">
                    {files.map((file, idx) => (
                      <li
                        key={`${file.name}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-xs"
                      >
                        <span className="truncate font-medium text-foreground">
                          {file.name} ({(file.size / 1024 / 1024).toFixed(2)}{" "}
                          MB)
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFile(idx)}
                          aria-label={`Hapus ${file.name}`}
                          className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-destructive cursor-pointer"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* STEP 4: TINJAU & KIRIM */}
          {step === 4 ? (
            <div className="space-y-6">
              <div className="space-y-3">
                <h2 className="text-base font-semibold text-foreground">
                  {t("wizard.reviewUnits")}
                </h2>
                <ul className="divide-y divide-border rounded-xl border border-border text-sm">
                  {draft.items.map((item) => {
                    const prod = productsById.get(item.productId);
                    if (!prod) return null;
                    return (
                      <li
                        key={item.productId}
                        className="flex items-center justify-between gap-4 px-4 py-3"
                      >
                        <span className="font-medium text-foreground">
                          {prod.name}
                        </span>
                        <span className="shrink-0 font-semibold text-primary">
                          {item.quantity} unit
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 rounded-xl border border-border p-4 text-sm">
                  <p className="text-xs font-semibold text-muted-foreground uppercase">
                    {t("wizard.reviewSchedule")}
                  </p>
                  <p className="font-medium text-foreground">
                    Mulai: {draft.startDate} · {durationDays} hari
                  </p>
                  <p className="text-muted-foreground">
                    {effectiveCity}
                    {isOutside ? " (Luar Jabodetabek · Perlu konfirmasi)" : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {draft.deliveryAddress}
                  </p>
                  {draft.notes ? (
                    <p className="pt-1 text-xs text-muted-foreground">
                      Catatan: {draft.notes}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5 rounded-xl border border-border p-4 text-sm">
                  <p className="text-xs font-semibold text-muted-foreground uppercase">
                    {t("wizard.reviewCompany")}
                  </p>
                  <p className="font-medium text-foreground">
                    {draft.companyName}
                  </p>
                  <p className="text-muted-foreground">
                    {draft.contactName}
                    {draft.contactRole ? ` (${draft.contactRole})` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {draft.contactEmail} · {draft.contactPhone}
                  </p>
                  <p className="pt-1 text-xs text-muted-foreground">
                    {t("wizard.reviewDocuments")}:{" "}
                    {files.length > 0
                      ? files.map((f) => f.name).join(", ")
                      : t("wizard.noDocuments")}
                  </p>
                </div>
              </div>

              {!isAuthenticated ? (
                <div className="space-y-4 rounded-2xl border border-primary/30 bg-surface-subtle/70 p-5">
                  <p className="text-sm leading-relaxed text-foreground">
                    {t("wizard.loginRequiredNotice")}
                  </p>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Button variant="primary" size="lg" asChild>
                      <Link href="/login?next=/penawaran">
                        {t("wizard.loginToSubmitBtn")}
                      </Link>
                    </Button>
                    <Button variant="outline" size="lg" asChild>
                      <Link href="/register?next=/penawaran">
                        {t("wizard.registerToSubmitBtn")}
                      </Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="flex cursor-pointer items-start gap-3 text-sm text-foreground">
                    <input
                      type="checkbox"
                      data-field="consentAccepted"
                      checked={consentAccepted}
                      onChange={(e) => setConsentAccepted(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-input text-primary focus:ring-2 focus:ring-ring"
                    />
                    <span className="leading-relaxed">
                      {t("wizard.consentPrefix")}{" "}
                      <Link
                        href="/kebijakan-privasi"
                        className="font-semibold text-primary underline"
                      >
                        {t("wizard.consentLink")}
                      </Link>
                      .
                    </span>
                  </label>
                  {fieldErrors.consentAccepted ? (
                    <p className="text-xs text-destructive">
                      {fieldErrors.consentAccepted}
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          ) : null}

          <Separator />

          {/* Navigation Controls */}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              {step > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={handleBack}
                  disabled={isPending}
                  className="w-full sm:w-auto"
                >
                  {t("wizard.backBtn")}
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {t("wizard.draftSavedHint")}
                </span>
              )}
            </div>

            {step < 4 ? (
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={handleNext}
                className="w-full sm:w-auto"
              >
                {t("wizard.nextBtn")}
              </Button>
            ) : isAuthenticated ? (
              <Button
                type="button"
                variant="primary"
                size="lg"
                isLoading={isPending}
                disabled={isPending}
                onClick={handleSubmit}
                className="w-full sm:w-auto"
              >
                {isPending ? t("wizard.submittingBtn") : t("wizard.submitBtn")}
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
