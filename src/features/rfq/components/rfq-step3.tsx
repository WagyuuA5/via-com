"use client";

import type { ChangeEvent, Dispatch, SetStateAction } from "react";
import { useTranslations } from "next-intl";
import { FileUp, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { MAX_RFQ_FILES } from "../constants";
import type { RfqDraftState } from "../types";

type RfqStep3Props = {
  draft: RfqDraftState;
  setDraft: Dispatch<SetStateAction<RfqDraftState>>;
  companyNpwp: string;
  setCompanyNpwp: (val: string) => void;
  files: File[];
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onRemoveFile: (idx: number) => void;
  fieldErrors: Record<string, string>;
};

export function RfqStep3({
  draft,
  setDraft,
  companyNpwp,
  setCompanyNpwp,
  files,
  onFileChange,
  onRemoveFile,
  fieldErrors,
}: RfqStep3Props) {
  const t = useTranslations("rfq");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="rfq-company">{t("wizard.companyNameLabel")}</Label>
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
            <p id="err-companyName" className="text-xs text-destructive">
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
            <p id="err-contactName" className="text-xs text-destructive">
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
          <Label htmlFor="rfq-email">{t("wizard.contactEmailLabel")}</Label>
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
            <p id="err-contactEmail" className="text-xs text-destructive">
              {fieldErrors.contactEmail}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rfq-phone">{t("wizard.contactPhoneLabel")}</Label>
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
            <p id="err-contactPhone" className="text-xs text-destructive">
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
          <FileUp className="h-4 w-4 text-primary" aria-hidden="true" />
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
          onChange={onFileChange}
          disabled={files.length >= MAX_RFQ_FILES}
          className="sr-only"
        />
        {fieldErrors.files ? (
          <p className="text-xs text-destructive">{fieldErrors.files}</p>
        ) : null}

        {files.length > 0 ? (
          <ul className="space-y-1.5 pt-1">
            {files.map((file, idx) => (
              <li
                key={`${file.name}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-xs"
              >
                <span className="truncate font-medium text-foreground">
                  {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveFile(idx)}
                  aria-label={`Hapus ${file.name}`}
                  className="cursor-pointer rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
