"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { Button } from "@/components/ui/button";
import type { RfqDraftState, RfqRentalProductOption } from "../types";

type RfqStep4Props = {
  draft: RfqDraftState;
  productsById: Map<string, RfqRentalProductOption>;
  durationDays: number;
  effectiveCity: string;
  isOutside: boolean;
  files: File[];
  isAuthenticated: boolean;
  consentAccepted: boolean;
  setConsentAccepted: (val: boolean) => void;
  fieldErrors: Record<string, string>;
};

export function RfqStep4({
  draft,
  productsById,
  durationDays,
  effectiveCity,
  isOutside,
  files,
  isAuthenticated,
  consentAccepted,
  setConsentAccepted,
  fieldErrors,
}: RfqStep4Props) {
  const t = useTranslations("rfq");

  return (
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
                <span className="font-medium text-foreground">{prod.name}</span>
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
          <p className="font-medium text-foreground">{draft.companyName}</p>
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
  );
}
