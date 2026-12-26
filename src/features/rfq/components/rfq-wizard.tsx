"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  Check,
  Minus,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/features/catalog/utils";
import { cn } from "@/lib/utils";
import { submitRfqAction } from "../actions";
import {
  MAX_RFQ_FILES,
  MAX_RFQ_ITEMS,
  MAX_RFQ_QTY,
  getTodayIsoDate,
} from "../constants";
import type {
  RfqDraftItem,
  RfqDraftState,
  RfqRentalProductOption,
} from "../types";
import { calculateIndicativeTotals } from "../utils";

const StepLoadingFallback = () => (
  <div className="space-y-4 py-6" role="status" aria-live="polite">
    <div className="h-10 w-full animate-pulse rounded-xl bg-muted" />
    <div className="h-10 w-2/3 animate-pulse rounded-xl bg-muted" />
    <div className="h-24 w-full animate-pulse rounded-xl bg-muted" />
  </div>
);

const RfqStep2 = dynamic(
  () => import("./rfq-step2").then((m) => m.RfqStep2),
  { ssr: false, loading: StepLoadingFallback }
);
const RfqStep3 = dynamic(
  () => import("./rfq-step3").then((m) => m.RfqStep3),
  { ssr: false, loading: StepLoadingFallback }
);
const RfqStep4 = dynamic(
  () => import("./rfq-step4").then((m) => m.RfqStep4),
  { ssr: false, loading: StepLoadingFallback }
);
const RfqConfirmation = dynamic(
  () => import("./rfq-confirmation").then((m) => m.RfqConfirmation),
  { ssr: false, loading: StepLoadingFallback }
);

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

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files ?? []);
    const combined = [...files, ...incoming].slice(0, MAX_RFQ_FILES);
    const { validateRfqFileList } = await import("../schemas");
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

  const validateCurrentStep = async (
    targetStep: 1 | 2 | 3
  ): Promise<boolean> => {
    setFormError(null);
    const {
      rfqStep1Schema,
      rfqStep2Schema,
      rfqStep3Schema,
      validateRfqFileList,
    } = await import("../schemas");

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

  const handleNext = async () => {
    if (step < 4 && (await validateCurrentStep(step as 1 | 2 | 3))) {
      setStep((prev) => (prev + 1) as 1 | 2 | 3 | 4);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBack = () => {
    setFormError(null);
    setFieldErrors({});
    setStep((prev) => Math.max(1, prev - 1) as 1 | 2 | 3 | 4);
  };

  const handleSubmit = async () => {
    setFormError(null);
    const { rfqSubmitSchema } = await import("../schemas");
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
                <label
                  htmlFor="rfq-product-search"
                  className="text-sm leading-none font-medium text-foreground"
                >
                  {t("wizard.searchProductLabel")}
                </label>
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

              <hr className="border-t border-border" />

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

          {/* STEP 2: KEBUTUHAN (lazy-loaded) */}
          {step === 2 ? (
            <RfqStep2
              draft={draft}
              setDraft={setDraft}
              cities={cities}
              durationDays={durationDays}
              requiredMinDurationDays={indicative.requiredMinDurationDays}
              isOutside={isOutside}
              fieldErrors={fieldErrors}
            />
          ) : null}

          {/* STEP 3: PERUSAHAAN & KONTAK (lazy-loaded) */}
          {step === 3 ? (
            <RfqStep3
              draft={draft}
              setDraft={setDraft}
              companyNpwp={companyNpwp}
              setCompanyNpwp={setCompanyNpwp}
              files={files}
              onFileChange={(e) => {
                void handleFileChange(e);
              }}
              onRemoveFile={removeFile}
              fieldErrors={fieldErrors}
            />
          ) : null}

          {/* STEP 4: TINJAU & KIRIM (lazy-loaded) */}
          {step === 4 ? (
            <RfqStep4
              draft={draft}
              productsById={productsById}
              durationDays={durationDays}
              effectiveCity={effectiveCity}
              isOutside={isOutside}
              files={files}
              isAuthenticated={isAuthenticated}
              consentAccepted={consentAccepted}
              setConsentAccepted={setConsentAccepted}
              fieldErrors={fieldErrors}
            />
          ) : null}

          <hr className="border-t border-border" />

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
